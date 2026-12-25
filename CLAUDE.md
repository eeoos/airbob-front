# Airbob frontend

## Project

The backend is a separate `/api/v1` REST service. Its endpoints, fields, cookies, and validation are not owned here: adapt the frontend to the backend contract, not the reverse. Preserve credentialed requests and the `result` response format at the [HTTP boundary](./docs/architecture/current-frontend-architecture.md#api-boundary). Keep editor-specific validation local.

## Commands

- Before pushing, run `npm run verify`; it is the same command CI runs. CI does not cover the real backend, the Toss sandbox, or deployment.
- `test:local:preflight`, `test:local:core`, `test:local:toss`, `verify:local*`, `smoke:frontend*`, and `verify:live-integration` need a real local/live backend plus fixtures and credentials that are not in this repository. Do not invoke `playwright.local-integration.config.ts` directly; only the npm runners are supported. See `docs/qa/frontend-architecture-smoke.ko.md`.
- Use Node.js 26.x for development and verification. [CI](./.github/workflows/frontend.yml) reads [`.nvmrc`](./.nvmrc) and Vercel uses `engines.node` in [`package.json`](./package.json).
- Different Node builds can use different zlib versions even at the same Node release. When `test:public-config-build` is close to a bundle limit, compare the local result with CI and check both versions with `node -p "[process.version, process.versions.zlib]"`.
- Run `openspec` commands from the `openspec/` folder, for example `(cd openspec && openspec list)`, to avoid loading `.env*` files from the repository root. Use `(cd openspec && openspec init ..)` for initialization. It needs write access to the skill folders.

## Architecture

`docs/architecture/current-frontend-architecture.md` is the single source of truth for the current structure; when documents disagree, it wins. `docs/superpowers/plans/**`, `docs/archive/**`, and the July "freeze"/"structure refactor" docs are historical records — do not treat them as instructions. Domain vocabulary (Route Adapter, Screen Controller, Active Writer, …) is defined in `CONCEPTS.md`.

### Structure rules

- Fix a Knip failure by removing the dead code, not by adding ignores or artificial entries.

### Routing

Derive route view state (search filters, profile tabs, wishlist view) from the decoded URL props; do not mirror it into React state. Keep input drafts and open dialogs in local state. TanStack Query owns server data.

### Session and server state

`src/app/session/SessionProvider` is the only auth lifetime owner. Every identity change (login, logout, revocation) creates a new QueryClient generation, and feature query keys carry an explicit subject/epoch scope so one user's cached data cannot leak into another session.

### One active writer per mutation

Each mutable flow has one owner that issues its network mutations, usually a workflow under `src/workflows`. Route new callers through that owner instead of adding a second call site.

Open Toss only on explicit user action. Strip callback query parameters from browser history before rendering the authentication UI.

Follow the [payment recovery rules](./docs/architecture/current-frontend-architecture.md#current-state-ownership) when a response is lost. The outcome remains unknown. Do not start a new checkout or confirmation. Recover the original request through the [booking workflow](./src/workflows/booking-payment/). When the user retries checkout, reuse the exact body and idempotency key. If the confirmation response was lost, a reload may resume that confirmation only with a matching saved flow and callback credential. After a validated HTTP 202, poll using the operation receipt without resubmitting confirmation.

## Design

`DESIGN.md` defines the visual language. Use its semantic tokens for new UI. The default `Button` variant, `DatePicker`, and the search cards and map still use the legacy `--color-brand-coral*` tokens; do not globally remap them.

## Working rules from the repo docs

- Do not mix visual redesign with ownership/structure changes in one unit of work.
- When the production import graph or an owner changes, update `docs/architecture/current-frontend-architecture.md` and `docs/architecture/frontend-ownership-matrix.md` in the same change.
- Update the [browser data inventory](./docs/architecture/frontend-browser-data-inventory.md#change-rule) when adding browser storage, URL fields, artifacts or public configuration.
- Do not read or print the contents of `.env`, `.env.*`, `secrets/`, `~/.ssh/`, or `~/.aws/`. Use `.env.example` for public configuration examples when tool permissions allow.
- Keep QA credentials, fixture identifiers, payment keys, and transaction values out of files, docs, and commits. This repository is public.

## Skills

`pr-ai-review` and `pr-description` exist in two copies: Codex uses `.agents/skills/`, Claude Code uses `.claude/skills/`. Read the matching skill in full, and change both copies together.

## Pull requests

Write PR titles and bodies with the `pr-description` skill; the format is `.github/pull_request_template.md`. Commit subjects follow the title rule in the same skill.

## AI code review

Before pushing a branch whose PR changes code (not only `docs/` or `*.md`; agent policy in `CLAUDE.md`, `AGENTS.md`, `.claude/` and `.agents/`, and the review criteria `docs/development/code-review.md` count as code), follow the `pr-ai-review` skill: a Codex review of the branch diff, then verify each finding, show the verdicts to the user and wait for their confirmation before fixing, then fix and record. After opening the PR with the `claude-review` label, follow part B of the same skill.

When editing `claude-review.yml`, do not check out, install from, or run anything from the PR head, add an API key secret, switch to `pull_request_target`, or replace the pinned backend commit with a branch or tag. The review job holds an OIDC token and `pull-requests: write`.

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
