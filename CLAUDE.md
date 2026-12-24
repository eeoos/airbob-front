# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Airbob frontend (accommodation search, wishlist, booking/Toss payment, reviews, host listing management). The backend is a separate `/api/v1` REST service; its endpoints, fields, cookies, and validation are not owned here — adapt the frontend to the backend contract, never the reverse.

## Commands

- Before pushing, run `npm run verify`; it is the same command CI runs.
- [Production builds](./README.md#frontend-setup) require an HTTPS origin in `REACT_APP_API_URL`. The app appends `/api/v1`.
- Use `test:ci` (no coverage) for a single file; `test:ci:no-cache` and `test:coverage` enforce global coverage thresholds and are meant for the full suite.
- `test:local:*`, `verify:local:*`, `smoke:frontend*`, and `verify:live-integration` need a real local/live backend plus out-of-band fixtures and credentials. Do not invoke `playwright.local-integration.config.ts` directly; only the npm runners are supported. See `docs/qa/frontend-architecture-smoke.ko.md`.
- The bundle size that `test:public-config-build` measures depends on the Node version: Node 26 measured about 200 gzip bytes less than Node 22, enough for a local pass to fail in CI when the budget is tight. Measure with a Node version CI uses before pushing a change to code loaded on first paint.
- Run `openspec` commands from the `openspec/` folder, for example `(cd openspec && openspec list)`. In the agent sandbox they exit 1 with no output from the repository root, where the CLI auto-loads the `.env*` files that agents may not read. Pass `..` to `init` and run it outside the sandbox, which blocks writes to the skill folders: `(cd openspec && openspec init ..)`.

## Architecture

`docs/architecture/current-frontend-architecture.md` is the single source of truth for the current structure; when documents disagree, it wins. `docs/superpowers/plans/**`, `docs/archive/**`, and the July "freeze"/"structure refactor" docs are historical records — do not treat them as instructions. Domain vocabulary (Route Adapter, Screen Controller, Active Writer, …) is defined in `CONCEPTS.md`.

### Structure rules

- The old global roots (`src/{api,components,contexts,hooks,layouts,query,routes,types,utils}`) are deleted and must not be recreated.
- Knip runs globally in strict production mode: any unused file, export, or type export fails. Do not add ignores or artificial entries — remove the dead code.
- A new or renamed feature root must be added to `architecture-ratchet.json` in the same commit; entries are never removed while the feature exists.

### Routing

The URL (via codecs) is the durable authority for route view state (search filters, profile tabs, wishlist view); controllers derive from decoded props and do not mirror it into React state. `src/app/shells/**` owns the single `<main>` landmark; page width/gutters come only from `shared/ui/PageContainer`.

### Session and server state

`src/app/session/SessionProvider` is the only auth lifetime owner. Every identity change (login, logout, revocation) creates a new QueryClient generation, and feature query keys carry an explicit subject/epoch scope so one user's cached data cannot leak into another session. There is no singleton QueryClient or global auth context.

### One active writer per mutation

Each mutable flow has exactly one workflow (under `src/workflows`) that may issue its network mutations; never add a second call site.

Open Toss only on explicit user action. Strip callback query parameters from browser history before rendering the authentication UI.

Follow the [payment recovery rules](./docs/architecture/current-frontend-architecture.md#current-state-ownership) when a response is lost. The outcome remains unknown. Do not start a new checkout or confirmation. When the user retries checkout, reuse the exact body and idempotency key. If the confirmation response was lost, a reload may resume that confirmation only with a matching saved flow and callback credential. After a validated HTTP 202, poll using the operation receipt without resubmitting confirmation.

### Environment

Browser config is injected through exact `process.env.REACT_APP_*` defines in `vite.config.ts`; `import.meta.env` is intentionally closed (`envPrefix: []`). Adding a new public env var requires updating the allowlist in `scripts/architecture/validate-public-build-env.mjs`.

## Design

`DESIGN.md` defines the visual language. Brand is Airbob sky blue; legacy coral tokens remain only for routes not yet redesigned — do not globally remap them.

## Working rules from the repo docs

- Do not mix visual redesign with ownership/structure changes in one unit of work.
- When the production import graph or an owner changes, update `docs/architecture/current-frontend-architecture.md` and `docs/architecture/frontend-ownership-matrix.md` in the same change.
- Update the [browser data inventory](./docs/architecture/frontend-browser-data-inventory.md#change-rule) when adding browser storage, URL fields, artifacts or public configuration.
- Never write QA credentials, fixture identifiers, payment keys, or transaction values into files, docs, or commits.

## Pull requests

Write PR titles and bodies with the `pr-description` skill; the format is `.github/pull_request_template.md`. Commit subjects follow the title rule in the same skill.

## AI code review

Before pushing a branch whose PR changes code (not only `docs/` or `*.md`; agent policy in `CLAUDE.md`, `AGENTS.md`, `.claude/` and `.agents/`, and the review criteria `docs/development/code-review.md` count as code), follow the `pr-ai-review` skill: a Codex review of the branch diff, then verify each finding, show the verdicts to the user and wait for their confirmation before fixing, then fix and record. After opening the PR with the `claude-review` label, follow part B of the same skill.

The Claude review runs from two workflows: `claude-review-request.yml` (`pull_request`, no permissions, runs nothing) and `claude-review.yml` (`workflow_run`, default-branch code). The review job takes its script from the backend repository (`eeoos/airbob`, `scripts/ci`) at the commit pinned in `claude-review.yml` and authenticates by workload identity federation. Never check out, install from, or run anything from the PR head in that job, and do not add an API key secret, switch to `pull_request_target`, or replace the pinned commit with a branch or tag.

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
