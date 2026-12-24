# Airbob frontend

[CLAUDE.md](./CLAUDE.md) is the shared source of project rules. Consult the sections relevant to your change.

## Development and verification

Use Node 22.x (22.13.0 or later) or 24.x. Gzip size varies by Node version, so measure initial bundle size with `npm run test:public-config-build` on a [CI version](./.github/workflows/frontend.yml) (22.13.0 or 24.0.0).

- Setup and development — `npm ci`, then `npm run dev`.
- Production build — `npm run build`. Set `REACT_APP_API_URL` to an HTTPS origin without `/api/v1`. The app appends that path.
- Focused tests — `npm run test:ci -- <test-file>`. Use `npm run test:ci:no-cache` for the full suite with global coverage thresholds.
- Static checks — `npm run typecheck`, `npm run lint:strict`, `npm run format:check`.
- Architecture and browser checks — `npm run verify:architecture` and `npm run verify:browser`. The browser suite needs Playwright Chromium.
- Before pushing — run `npm run verify` for the full CI suite, including a production build with test configuration and browser tests.
- OpenSpec — run `openspec` commands from the `openspec/` folder, for example `(cd openspec && openspec list)`. In the agent sandbox they can exit 1 with no output from the repository root, where the CLI auto-loads the `.env*` files that agents may not read. Pass `..` to `init` and run it outside the sandbox, which blocks writes to the skill folders: `(cd openspec && openspec init ..)`.

CI excludes real backend, Toss sandbox and deployment checks. Use the [integration runbook](./docs/qa/frontend-architecture-smoke.ko.md) and its npm runners for those checks.
Keep QA credentials, fixture identifiers, payment keys and transaction values out of files and commits.

## Architecture and ownership

- [Current architecture](./docs/architecture/current-frontend-architecture.md) takes precedence over [historical plans](./CLAUDE.md#architecture). When production imports or ownership change, update it and the [ownership matrix](./docs/architecture/frontend-ownership-matrix.md) together.
- Register new or renamed feature roots in [architecture-ratchet.json](./architecture-ratchet.json) in the same commit.
- Import features through their [public interfaces](./docs/architecture/frontend-migration-rules.md#5-enforce-dependency-direction) in the app layer. Do not recreate [retired global directories](./CLAUDE.md#structure-rules).
- For Knip failures, remove unused production code. Do not add ignores or artificial entry points to silence the check.
- Keep one active writer per mutation. Route new callers through the existing owner.
- When adding browser storage, URL fields, artifacts or public configuration, update the [browser data inventory](./docs/architecture/frontend-browser-data-inventory.md#change-rule).

## API, session and state

- The backend owns `/api/v1` fields, cookies and server validation. Preserve credentialed requests and the `result` response format at the [HTTP boundary](./docs/architecture/current-frontend-architecture.md#api-boundary). Keep editor-specific validation local.
- [SessionProvider](./CLAUDE.md#session-and-server-state) owns login, logout and session revocation. Each identity change gets a fresh QueryClient. Scope feature queries by `subject` and `epoch` to isolate cached data.
- Add public `process.env.REACT_APP_*` variables to the [build allowlist](./scripts/architecture/validate-public-build-env.mjs). Keep Vite’s prefix-based `import.meta.env` exposure disabled.

## Routing and design

- Derive committed search filters, profile tabs and wishlist views from [URL codecs](./CLAUDE.md#routing). Keep input drafts and open dialogs local. TanStack Query owns server data.
- The app shell owns the single `<main>`. Use `PageContainer` for page width and gutters.
- Use [Airbob semantic tokens](./DESIGN.md) for new UI. Preserve legacy coral tokens for routes awaiting redesign. Keep visual redesign separate from ownership changes.

## Booking and payment

- Open Toss only on explicit user action. Strip callback query parameters from browser history before rendering the authentication UI.
- A lost response leaves the outcome unknown. Recover the original request through the [booking workflow](./src/workflows/booking-payment/) without starting a new checkout or confirmation.
- When the user retries checkout, reuse the exact body and idempotency key. If the confirmation response was lost, a reload may resume that confirmation only with a matching saved flow and callback credential.
- After a validated HTTP 202 confirmation response, use the [operation receipt](./docs/architecture/current-frontend-architecture.md#current-state-ownership) to poll for the outcome. Do not submit another confirmation.

## Codex skills

Read the matching skill in full from `.agents/skills/`. The copies in `.claude/skills/` are for Claude Code only.

- Commit subjects and PR titles or bodies — [pr-description](./.agents/skills/pr-description/SKILL.md).
- Before pushing code and after opening a PR with the `claude-review` label — [pr-ai-review](./.agents/skills/pr-ai-review/SKILL.md). [Review scope](./CLAUDE.md#ai-code-review) includes changes to this file.
- When editing `claude-review.yml`, follow the [review workflow restrictions](./CLAUDE.md#ai-code-review) on PR code execution, triggers and credentials.

## Behavioral guidelines

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

### 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:

- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

### 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

### 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:

- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:

- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

### 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:

- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:

```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.
