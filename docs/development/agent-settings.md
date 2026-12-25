# Claude Code·Codex 설정 위치

일반 개발에서는 두 도구 모두 사용자와 실행 환경의 샌드박스, 네트워크, 승인 정책을 따른다. 저장소에 자동 ESLint·테스트 훅이나 상대 도구의 설정 변경을 제한하는 규칙은 없다.

공통 작업 규칙은 `CLAUDE.md`에만 적는다. `AGENTS.md`는 `CLAUDE.md`를 가리키는 심볼릭 링크라서 Codex도 같은 내용을 읽는다. 한 도구에만 해당하는 규칙은 어느 도구용인지 함께 적는다. PR의 Claude 리뷰 스크립트는 `CLAUDE.md`에 적힌 글을 그대로 읽고 링크나 import를 따라가지 않으므로, 원본은 `CLAUDE.md`로 유지한다. 아키텍처 문서나 설정 등 원본이 바뀌면 그 내용을 요약한 `CLAUDE.md`도 같은 변경에서 갱신한다.

## 민감정보와 PR 리뷰

| 실행 환경                  | 저장소에서 적용하는 규칙                                                                                               |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Codex 일반 개발            | `AGENTS.md`의 민감정보 열람·출력 금지 지침을 따른다. 저장소가 별도의 권한 프로필이나 파일 접근 차단을 적용하지 않는다. |
| Claude Code 일반 개발      | `.claude/settings.json`의 `permissions.deny`로 `.env`, `.env.*`, `secrets/`, `~/.ssh`, `~/.aws` 읽기를 제한한다.       |
| 두 도구의 PR 전 Codex 리뷰 | `.codex/review.toml`의 `airbob-front-readonly`로 민감정보 읽기, 파일 쓰기, 네트워크 접속을 차단한다.                   |

Claude Code의 [읽기 금지 규칙](https://code.claude.com/docs/en/permissions#what-read-and-edit-rules-cover)은 내장 파일 도구와 일부 셸 명령에 적용된다. 별도 스크립트가 직접 파일을 여는 경우까지 운영체제에서 차단하려면 샌드박스가 필요하다.

`src/verification-gate.test.ts`는 `.env.example`을 읽는다. Claude Code의 `Read(.env.*)`는 이 파일도 포함한다. Codex 리뷰에서는 `.env.example`만 예외로 두기 위해 `example`의 글자마다 거부 패턴을 나눴다.

Claude Code 샌드박스에서는 읽기 거부 규칙이 `npm run verify`의 하위 프로세스에도 적용된다. 공개 예시 파일 접근이 막혀 검증이 실패하면, 관리 정책이 허용하는 경우 `.claude/settings.local.json`의 [`sandbox.filesystem.allowRead`](https://code.claude.com/docs/en/settings-reference#sandbox-filesystem-allowread) 목록에 `./.env.example`만 추가한다. 다른 환경 파일의 읽기 거부 규칙은 유지한다.

## 리뷰 프로필 사용법

Codex CLI 0.180.0은 `[permissions]`를 정의하고 기본 프로필과 샌드박스 모드를 모두 생략하면 시작하지 못한다. 그래서 리뷰 설정은 별도 파일에 둔다. 첫 번째 `-c`가 하나의 설정을 받으므로 파일에는 `permissions.airbob-front-readonly` 항목 하나만 둔다.

두 `pr-ai-review` 스킬은 리뷰 대상이 자기 권한을 바꾸지 못하도록 PR 대상 브랜치에서 프로필을 읽는다. 재리뷰에서도 출처를 유지한다. `-s read-only`로 바꾸면 프로젝트의 민감정보 거부 패턴이 빠진다.

현재 샌드박스가 OpenAI 접속이나 `~/.codex` 쓰기를 막을 때만 리뷰 시작에 필요한 승인을 요청한다. 승인 후에도 리뷰어의 읽기 전용 프로필은 유지한다.

저장소 루트에서 아래 명령으로 모델 호출 없이 권한을 확인한다. `origin/main`은 실제 PR 대상 브랜치로 바꾼다. 프로필을 추가하거나 수정한 PR에서는 변경 내용을 먼저 검토한 뒤 해당 커밋의 전체 SHA를 `origin/main` 자리에 넣어 새 프로필을 별도로 검사한다. 실제 리뷰에 검사한 커밋의 프로필을 쓰는 경우는 대상 브랜치에 파일이 없는 최초 도입 때뿐이다.

빈 파일로 공개 예시의 읽기 허용, 민감 경로의 읽기 거부와 쓰기 거부를 확인한다. 종료 코드가 0이어야 한다.

```sh
(
  set -e
  review_profile=$(git show origin/main:.codex/review.toml)
  mkdir -p .cache/review
  probe=$(mktemp -d .cache/review/permissions.XXXXXXXX)
  trap 'rm -rf -- "$probe"' EXIT
  mkdir "$probe/secrets"
  touch "$probe/.env.example" "$probe/.env" "$probe/.env.probe" "$probe/secrets/probe"
  codex sandbox -c "$review_profile" -c default_permissions="airbob-front-readonly" -- sh -c '
    test -r "$1/.env.example" && test ! -w "$1/.env.example" &&
    test ! -r "$1/.env" && test ! -r "$1/.env.probe" && test ! -r "$1/secrets/probe"
  ' sh "$probe"
)
```

## 설정을 바꿀 때

- 전역 설정은 `~/.codex/config.toml`과 `~/.claude/settings.json`에 있다. `.claude/settings.local.json`은 개인용이며 커밋하지 않는다.
- 공통 민감정보 범위를 바꾸면 `CLAUDE.md`, `.claude/settings.json`, `.codex/review.toml`을 함께 확인한다.
- `pr-ai-review`와 `pr-description`은 Codex용 `.agents/skills/`와 Claude Code용 `.claude/skills/`에 있다. 규칙을 바꾸면 두 사본을 함께 고친다.
- **스킬 본문 길이.** Codex는 `$이름`으로 부른 스킬의 `SKILL.md`를 앞 8,000바이트만 넣고, 잘렸다고 알리지 않는다. 그래서 이보다 긴 `.agents/skills/pr-ai-review/SKILL.md`는 첫머리에 파일을 끝까지 읽으라고 적었다. Codex용 스킬을 늘리거나 고칠 때 크기를 확인한다.

## worktree에서

- 상위 폴더에서 연 세션에는 `.claude/worktrees/` 아래의 worktree를 따로 보호하는 규칙이 없다. 해당 worktree의 설정을 적용하려면 그 안에서 새 세션을 시작한다.
- worktree마다 `npm ci`로 `node_modules`를 따로 설치한다. 없거나 다른 체크아웃으로 가는 링크면 샌드박스 안의 테스트가 임시 파일을 쓰지 못해 시작하지 못한다.
- 연결된 worktree에서는 실제 Git 폴더가 작업 폴더 밖에 있다. 현재 샌드박스가 그 폴더 쓰기를 막으면 커밋과 fetch는 실패하고, push는 원격에 올린 뒤 로컬의 추적 브랜치 갱신만 실패한다(종료 코드 0, `update_ref failed` 오류).
