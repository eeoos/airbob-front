# Claude Code·Codex 설정 위치

이 저장소는 AI 코딩 도구 두 가지(Claude Code, Codex CLI)에 같은 제한을 둔다. 두 도구는 설정 파일을 따로 읽으므로 같은 규칙이 두 곳에 있다. 이 문서는 어떤 규칙이 어느 파일에 있는지 적는다. 값은 각 파일이 기준이다.

공통 작업 규칙은 `AGENTS.md`에만 적는다. Codex는 이 파일을 직접 읽고, Claude Code는 `CLAUDE.md`의 `@AGENTS.md` 한 줄로 불러온다. Claude Code에만 필요한 규칙은 `CLAUDE.md`의 그 줄 아래에 적는다. 아키텍처 문서나 설정 등 원본이 바뀌면 그 내용을 요약한 `AGENTS.md`도 같은 변경에서 갱신한다.

이 저장소에는 파일을 편집한 뒤 ESLint를 실행하거나 응답을 마치기 전에 `npm test`를 실행하는 프로젝트 훅이 없다.

## 규칙별 위치

| 규칙                                                                       | Claude Code (`.claude/`)                                                                                  | Codex (`.codex/`)                              |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `.env`, `.env.*`, `secrets/` 읽기 금지                                     | `settings.json`의 `permissions.deny`                                                                      | `config.toml`의 `airbob-front-readonly` 프로필 |
| `~/.ssh`, `~/.aws` 읽기 금지                                               | `settings.json`의 `permissions.deny`(Read 도구)와 `sandbox.filesystem.denyRead`(샌드박스 안의 명령)       | `config.toml`의 `airbob-front-readonly` 프로필 |
| 쓰기는 프로젝트 폴더와 임시 폴더만                                         | `settings.json`의 `sandbox.filesystem.allowWrite`(프로젝트 폴더는 기본 허용)                              | `config.toml`의 `airbob-front` 프로필          |
| 상대 도구의 설정 파일 쓰기 제한                                            | `settings.json`의 `permissions.ask`(Edit·Write 도구)와 `sandbox.filesystem.denyWrite`(샌드박스 안의 명령) | `config.toml`의 `airbob-front` 프로필          |
| 미리 허용한 주소는 GitHub(`github.com`, `api.github.com`)과 npm 레지스트리 | `settings.json`의 `sandbox.network`                                                                       | `config.toml`의 `airbob-front` 프로필          |
| PR 절차 스킬(`pr-ai-review`, `pr-description`)                             | `skills/`                                                                                                 | `.codex/` 밖의 `.agents/skills/`               |

Codex 프로필은 두 개다. `airbob-front`가 기본이다. `airbob-front-readonly`는 쓰기와 네트워크까지 막은 리뷰용이고 `pr-ai-review` 스킬이 쓴다.

Codex 프로필은 `.agents/`에 쓰지 못한다. `.codex/`처럼 Codex가 기본으로 막는 폴더다.

## 저장소 밖의 파일

사람마다 다르고 커밋되지 않는다.

| 파일                          | 이 저장소와의 관계                                                                                                                                                         |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `~/.claude/settings.json`     | 사용자 전역 설정. `sandbox.network.strictAllowlist`가 `true`면 허용하지 않은 주소를 막는다. 이때 저장소의 `allowedDomains`는 무시되므로, 필요한 주소는 이 파일에도 넣는다. |
| `.claude/settings.local.json` | 개인용 허용 규칙. 커밋하지 않는다.                                                                                                                                         |
| `~/.codex/config.toml`        | 이 저장소가 신뢰(`trust_level = "trusted"`)로 등록돼 있어야 `.codex/config.toml`이 읽힌다.                                                                                 |

## 두 도구가 다르게 동작하는 곳

- **`.env.example`.** `src/verification-gate.test.ts`가 이 파일을 읽으므로 테스트가 읽을 수 있어야 한다.
  - Claude Code: `sandbox.filesystem.allowRead`로 샌드박스 안의 명령에만 열었다. Claude의 Read 도구는 여전히 읽지 못한다.
  - Codex: 막은 패턴 안의 파일 하나만 다시 열 수 없다. 그래서 `.env.*`를 `example`의 글자마다 나눈 패턴으로 써서 `.env.example`만 남겼다.
- **목록 밖 주소.** Codex는 허용 목록에 없는 주소를 막는다. Claude Code는 거부 목록(`deniedDomains`)에 적은 주소만 저장소 설정으로 막는다. 허용 목록에도 거부 목록에도 없는 주소는 권한 모드에 따라 사용자에게 묻거나, 묻지 않고 연결한다. 이런 주소까지 막으려면 `~/.claude/settings.json`에 `sandbox.network.strictAllowlist: true`를 둔다. 이 값은 저장소 파일로는 켤 수 없다.
- **Codex의 주소 제한.** 실험 기능 `network_proxy`가 켜져 있어야 동작한다. 꺼지면 네트워크가 전부 열린다.
- **Codex의 `-s`(`--sandbox`) 옵션.** 이 옵션을 주면 프로필 전체가 무시돼 읽기 금지가 풀린다. 프로필은 `-c default_permissions="<이름>"`으로 고른다.
- **스킬 본문 길이.** Codex는 `$이름`으로 부른 스킬의 `SKILL.md`를 앞 8,000바이트만 넣고, 잘렸다고 알리지 않는다. 그래서 이보다 긴 `.agents/skills/pr-ai-review/SKILL.md`는 첫머리에 파일을 끝까지 읽으라고 적었다. Codex용 스킬을 늘리거나 고칠 때 크기를 확인한다.
- **설정 파일 보호.** 두 도구는 다음 경로에 쓰기를 제한한다.
  - Codex 프로필은 `.claude/settings.json`, `.claude/settings.local.json`, `.claude/worktrees`를 읽기 전용으로 둔다. `.codex/`는 Codex가 기본으로 막는다.
  - Claude Code가 편집 도구(Edit, Write)로 `.codex/`를 고치려 하면 사용자에게 묻는다(`permissions.ask`). 샌드박스 안의 명령은 `.codex/`에 쓰지 못한다(`sandbox.filesystem.denyWrite`).
  - Claude Code가 샌드박스 밖에서 돌리는 명령은 이 제한을 받지 않는다. 그런 명령은 실행 전에 권한 확인을 거친다. 확인은 사용자가 하고, auto 모드에서는 분류기가 한다.
  - `.claude/`는 Claude Code가 보호 경로로 다룬다. 고치려 하면 기본 모드에서는 사용자에게 묻고, auto 모드에서는 분류기가 판단하고, 권한 우회 모드에서는 묻지 않는다.

## worktree에서

- 쓰기 제한은 각 도구가 실행된 폴더 기준이다. Codex 프로필은 `.claude/worktrees`를 읽기 전용으로 둬서, 상위 폴더에서 연 세션이 그 안의 worktree를 고치지 못한다. worktree의 파일은 그 worktree에서 연 세션으로 고친다.
- 상위 폴더에서 연 세션의 셸 명령이 worktree의 `.codex/`를 고치지 못하게 `sandbox.filesystem.denyWrite`에 `.claude/worktrees/*/.codex`를 뒀다.
- 이 패턴은 macOS에서만 동작한다. Linux에서는 걸리지 않으므로, 상위 폴더에서 연 세션으로 그 안의 worktree를 작업하지 말고 그 worktree에서 세션을 시작한다.
- 쓰기 금지 때문에 `.codex/`의 파일을 만들거나 지우거나 바꾸는 Git 명령은 Claude Code의 샌드박스 안에서 실패한다. worktree 만들기와 지우기(`git worktree add`, `git worktree remove`), 이 파일들이 서로 다른 브랜치 사이의 전환과 병합이 그렇다. 이런 명령은 샌드박스 밖에서 실행한다.
- worktree마다 `npm ci`로 `node_modules`를 따로 설치한다. 없거나 다른 체크아웃으로 가는 링크면 샌드박스 안의 테스트가 임시 파일을 쓰지 못해 시작하지 못한다.
- Codex는 연결된 worktree에서 실제 Git 폴더에 쓰지 못한다. 실제 Git 폴더가 작업 폴더 밖에 있어 프로필이 쓰기를 막는다. 커밋과 fetch는 실패하고, push는 원격에 올린 뒤 로컬의 추적 브랜치 갱신만 실패한다(종료 코드 0, `update_ref failed` 오류).

## 규칙을 바꿀 때

1. 위 표의 같은 행에 있는 두 파일을 함께 고친다.
2. 허용 주소를 늘릴 때는 `~/.claude/settings.json`의 목록도 확인한다("저장소 밖의 파일" 참고).
3. 적용됐는지 확인한다.
   - Claude Code: `/permissions`, `/sandbox`
   - Codex: `codex doctor`(적용된 샌드박스 요약), `codex sandbox -P <프로필> -- <명령>`(모델 호출 없이 그 프로필로 명령 실행)
