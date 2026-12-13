# Claude Code·Codex 설정 위치

이 저장소는 AI 코딩 도구 두 가지(Claude Code, Codex CLI)에 같은 제한과 자동 검사를 건다. 두 도구는 설정 파일을 따로 읽으므로 같은 규칙이 두 곳에 있다. 이 문서는 어떤 규칙이 어느 파일에 있는지 적는다. 값은 각 파일이 기준이다.

작업 규칙은 `CLAUDE.md`에만 적는다. Codex가 읽는 `AGENTS.md`는 `CLAUDE.md`와 `.claude/skills/`를 가리키기만 한다.

훅은 `jq`와 Codex CLI(`codex`)가 설치돼 있어야 돈다.

## 규칙별 위치

| 규칙                                                                       | Claude Code (`.claude/`)                                                                            | Codex (`.codex/`)                              |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `.env`, `.env.*`, `secrets/` 읽기 금지                                     | `settings.json`의 `permissions.deny`                                                                | `config.toml`의 `airbob-front-readonly` 프로필 |
| `~/.ssh`, `~/.aws` 읽기 금지                                               | `settings.json`의 `permissions.deny`(Read 도구)와 `sandbox.filesystem.denyRead`(샌드박스 안의 명령) | `config.toml`의 `airbob-front-readonly` 프로필 |
| 쓰기는 프로젝트 폴더와 임시 폴더만                                         | `settings.json`의 `sandbox.filesystem.allowWrite`(프로젝트 폴더는 기본 허용)                        | `config.toml`의 `airbob-front` 프로필          |
| 미리 허용한 주소는 GitHub(`github.com`, `api.github.com`)과 npm 레지스트리 | `settings.json`의 `sandbox.network`                                                                 | `config.toml`의 `airbob-front` 프로필          |
| 파일을 고치면 그 파일에 ESLint 실행                                        | `settings.json`의 `hooks.PostToolUse`, `hooks/post-edit.sh`                                         | `hooks.json`, `hooks/post-edit.sh`             |
| 파일을 고친 세션은 끝내기 전에 `npm test` 실행                             | `settings.json`의 `hooks.Stop`, `hooks/pre-stop.sh`                                                 | `hooks.json`, `hooks/pre-stop.sh`              |

Codex 프로필은 두 개다. `airbob-front`가 기본이다. `airbob-front-readonly`는 쓰기와 네트워크까지 막은 리뷰용이고 `pr-ai-review` 스킬이 쓴다.

## 저장소 밖의 파일

사람마다 다르고 커밋되지 않는다.

| 파일                          | 이 저장소와의 관계                                                                                                                                                                             |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `~/.claude/settings.json`     | 사용자 전역 설정. `sandbox.network.strictAllowlist`가 `true`면 목록 밖 주소를 막는다. 이때 저장소의 `allowedDomains`는 무시되고 이 파일의 목록만 적용되므로, 필요한 주소는 이 파일에도 넣는다. |
| `.claude/settings.local.json` | 개인용 허용 규칙. 커밋하지 않는다.                                                                                                                                                             |
| `~/.codex/config.toml`        | 이 저장소가 신뢰(`trust_level = "trusted"`)로 등록돼 있어야 `.codex/config.toml`이 읽힌다. 훅 승인 기록(`[hooks.state]`)도 여기에 남는다.                                                      |

## 두 도구가 다르게 동작하는 곳

- **`.env.example`.** `src/verification-gate.test.ts`가 이 파일을 읽으므로 테스트가 읽을 수 있어야 한다.
  - Claude Code: `sandbox.filesystem.allowRead`로 샌드박스 안의 명령에만 열었다. Claude의 Read 도구는 여전히 읽지 못한다.
  - Codex: 막은 패턴 안의 파일 하나만 다시 열 수 없다. 그래서 `.env.*`를 `example`의 글자마다 나눈 패턴으로 써서 `.env.example`만 남겼다.
- **목록 밖 주소.** Codex는 목록 밖 주소를 막는다. Claude Code는 저장소 설정만으로는 막지 않는다. 권한 모드에 따라 사용자에게 묻거나, 묻지 않고 연결한다. 무조건 막으려면 `~/.claude/settings.json`에 `sandbox.network.strictAllowlist: true`를 둔다. 이 값은 저장소 파일로는 켤 수 없다.
- **Codex의 주소 제한.** 실험 기능 `network_proxy`가 켜져 있어야 동작한다. 꺼지면 네트워크가 전부 열린다.
- **Codex의 `-s`(`--sandbox`) 옵션.** 이 옵션을 주면 프로필 전체가 무시돼 읽기 금지가 풀린다. 프로필은 `-c default_permissions="<이름>"`으로 고른다.
- **Codex 훅 승인.** Codex는 사용자가 승인하지 않은 훅을 실행하지 않는다. Codex 안에서 `/hooks`로 승인한다.
  - 승인은 `hooks.json`의 절대 경로와 훅 선언(이벤트, matcher, 명령)에 묶인다. 다른 폴더(worktree 포함)에서 열거나 선언을 바꾸면 다시 승인해야 한다.
  - `hooks/*.sh`의 내용은 승인 대상이 아니다. 스크립트를 바꿔도 다시 묻지 않으므로 리뷰에서 확인한다.
- **훅과 샌드박스.** 두 도구 모두 훅은 샌드박스 밖에서 돈다. 그런데 훅이 돌리는 ESLint 설정과 테스트는 에이전트가 고칠 수 있는 코드다. 그래서 훅 스크립트는 이 검사를 `codex sandbox -P airbob-front`로 감싸 Codex 프로필의 제한 안에서 돌린다. Claude Code의 훅도 같은 방법을 쓴다.
- **Stop 훅이 막는 횟수.** Claude Code는 스스로 횟수를 제한한다. Codex는 제한이 없어 `pre-stop.sh`가 세 번 실패하면 더 막지 않고 경고를 낸다.

## worktree에서

- Claude Code 세션이 도중에 worktree로 들어가도 `CLAUDE_PROJECT_DIR`은 처음 폴더 그대로다. 그래서 편집 훅은 고친 파일이 속한 체크아웃을, Stop 훅은 세션이 지금 있는 폴더의 체크아웃을 검사한다.
- worktree마다 `npm ci`로 `node_modules`를 따로 설치한다. 없거나 다른 체크아웃으로 가는 링크면 샌드박스 안의 테스트가 임시 파일을 쓰지 못해 시작하지 못한다.
- Codex는 연결된 worktree에서 커밋하지 못한다. 실제 Git 폴더가 작업 폴더 밖에 있어 프로필이 쓰기를 막는다.

## 테스트 표시 파일

끝내기 전 테스트는 파일을 고친 세션만 돌린다. 이를 위해 훅이 Git 폴더 안에 세션별 표시 파일을 둔다.

- 편집 훅이 고친 파일이 속한 체크아웃의 Git 폴더에 `claude-test-pending-<세션 ID>`(Codex는 `codex-test-pending-<세션 ID>`)를 만든다. 이 저장소의 파일을 Edit/Write(Codex는 `apply_patch`)로 고쳤을 때만 만든다.
- Stop 훅은 세션이 있는 체크아웃에 자기 세션의 표시 파일이 있을 때만 `npm test`를 돌리고, 통과하면 지운다.
- 셸 명령으로 고친 파일은 감지하지 못한다.
- 세션이 테스트를 통과하기 전에 닫히면 표시 파일이 남는다. 다른 세션은 읽지 않으므로 지워도 된다.
- 같은 폴더에서 두 세션이 함께 작업하면 테스트가 서로의 미완성 파일을 본다. 세션마다 worktree를 쓰면 피할 수 있다.

## 규칙을 바꿀 때

1. 위 표의 같은 행에 있는 두 파일을 함께 고친다.
2. 허용 주소를 늘릴 때는 `~/.claude/settings.json`의 목록도 확인한다("저장소 밖의 파일" 참고).
3. 적용됐는지 확인한다.
   - Claude Code: `/permissions`, `/sandbox`, `/hooks`
   - Codex: `codex doctor`(적용된 샌드박스 요약), `codex sandbox -P <프로필> -- <명령>`(모델 호출 없이 그 프로필로 명령 실행)
4. `.codex/hooks.json`을 바꿨으면 Codex에서 다시 승인한다.
