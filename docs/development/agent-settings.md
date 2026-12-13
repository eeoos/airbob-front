# Claude Code·Codex 설정 위치

이 저장소는 AI 코딩 도구 두 가지(Claude Code, Codex CLI)에 같은 제한과 자동 검사를 건다. 두 도구는 설정 파일을 따로 읽으므로 같은 규칙이 두 곳에 있다. 이 문서는 어떤 규칙이 어느 파일에 있는지 적는다. 값은 각 파일이 기준이다.

## 규칙별 위치

| 규칙                                           | Claude Code (`.claude/settings.json`)                      | Codex (`.codex/`)                              |
| ---------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------- |
| `.env`, `.env.*`, `secrets/` 읽기 금지         | `permissions.deny`                                         | `config.toml`의 `airbob-front-readonly` 프로필 |
| `~/.ssh`, `~/.aws` 읽기 금지                   | `sandbox.filesystem.denyRead`                              | `config.toml`의 `airbob-front-readonly` 프로필 |
| 쓰기는 프로젝트 폴더와 임시 폴더만             | `sandbox.filesystem.allowWrite`(프로젝트 폴더는 기본 허용) | `config.toml`의 `airbob-front` 프로필          |
| 네트워크는 GitHub과 npm 레지스트리만           | `sandbox.network`                                          | `config.toml`의 `airbob-front` 프로필          |
| 파일을 고치면 그 파일에 ESLint 실행            | `hooks.PostToolUse`                                        | `hooks.json`, `hooks/post-edit.sh`             |
| 파일을 고친 세션은 끝내기 전에 `npm test` 실행 | `hooks.Stop`                                               | `hooks.json`, `hooks/pre-stop.sh`              |

Codex 프로필은 두 개다. `airbob-front`가 기본이다. `airbob-front-readonly`는 쓰기와 네트워크까지 막은 리뷰용이고 `pr-ai-review` 스킬이 쓴다.

## 저장소 밖의 파일

사람마다 다르고 커밋되지 않는다.

| 파일                          | 이 저장소와의 관계                                                                                                                        |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `~/.claude/settings.json`     | 사용자 전역 설정. `sandbox.network.strictAllowlist`가 `true`면 저장소의 `allowedDomains`는 무시되고 이 파일의 목록만 적용된다.            |
| `.claude/settings.local.json` | 개인용 허용 규칙. 커밋하지 않는다.                                                                                                        |
| `~/.codex/config.toml`        | 이 저장소가 신뢰(`trust_level = "trusted"`)로 등록돼 있어야 `.codex/config.toml`이 읽힌다. 훅 승인 기록(`[hooks.state]`)도 여기에 남는다. |

## 두 도구가 다르게 동작하는 곳

- **`.env.example`.** `src/verification-gate.test.ts`가 이 파일을 읽으므로 테스트가 읽을 수 있어야 한다.
  - Claude Code: `sandbox.filesystem.allowRead`로 샌드박스 안의 명령에만 열었다. Claude의 Read 도구는 여전히 읽지 못한다.
  - Codex: 막은 패턴 안의 파일 하나만 다시 열 수 없다. 그래서 `.env.*`를 두 패턴으로 나눠 썼고, `.env.ex`로 시작하는 이름은 모두 읽힌다.
- **Codex의 `-s`(`--sandbox`) 옵션.** 이 옵션을 주면 프로필 전체가 무시돼 읽기 금지가 풀린다. 프로필은 `-c default_permissions="<이름>"`으로 고른다.
- **Codex의 주소 제한.** 실험 기능 `network_proxy`가 켜져 있어야 동작한다. 꺼지면 네트워크가 전부 열린다.
- **Codex 훅 승인.** Codex는 사용자가 승인하지 않은 훅을 실행하지 않는다. Codex 안에서 `/hooks`로 승인한다.
  - 승인은 `hooks.json`의 절대 경로와 훅 선언(이벤트, matcher, 명령)에 묶인다. 다른 폴더(worktree 포함)에서 열거나 선언을 바꾸면 다시 승인해야 한다.
  - `hooks/*.sh`의 내용은 승인 대상이 아니다. 스크립트를 바꿔도 다시 묻지 않으므로 리뷰에서 확인한다.
- **훅과 샌드박스.** 두 도구 모두 훅은 샌드박스 밖에서 돈다.
- **Stop 훅이 막는 횟수.** Claude Code는 스스로 횟수를 제한한다. Codex는 제한이 없어 `pre-stop.sh`가 세 번 실패하면 풀어 준다.

## 테스트 표시 파일

끝내기 전 테스트는 파일을 고친 세션만 돌린다. 이를 위해 훅이 `.git/` 안에 세션별 표시 파일을 둔다.

- 편집 훅이 `claude-test-pending-<세션 ID>`(Codex는 `codex-test-pending-<세션 ID>`)를 만든다. 저장소 안의 파일을 Edit/Write(Codex는 `apply_patch`)로 고쳤을 때만 만든다.
- Stop 훅은 자기 세션의 표시 파일이 있을 때만 `npm test`를 돌리고, 통과하면 지운다.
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
