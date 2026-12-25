# Concepts

Shared domain vocabulary for this project — entities, named processes, and status concepts with project-specific meaning. Glossary only, not a spec or catch-all.

## Frontend Verification Workflow

### Architecture Freeze

A historical July 2026 milestone that introduced executable boundary checks. It is superseded as an active architecture authority by `docs/architecture/current-frontend-architecture.md`; its tests remain useful evidence until their owning migration unit replaces them.

### Canonical Frontend Architecture

The single current-state source of truth at `docs/architecture/current-frontend-architecture.md`. Migration registries and historical reports link to it instead of restating the architecture.

### Cutover Registry

The route, workflow, and infrastructure ownership ledger at `docs/architecture/frontend-ownership-matrix.md`. Each migration slice records its old owner, target owner, active writer, compatibility path, rollback reader, and removal condition.

### Active Writer

The one implementation allowed to persist or mutate a given state slice during a migration window. Compatibility readers may translate legacy state, but they must not become a second writer.

### Compatibility Reader

A temporary read-only adapter that accepts legacy URLs, navigation state, cache entries, or browser data while the active writer emits only the target representation.

### Immutable Deployment Rollback

A frontend rollback that restores one recorded Git commit and its commit-specific Vercel deployment, including that deployment's own HTML and hashed assets. The previous deployment is retained rather than rebuilt or mixed with a candidate's files; live deep-link and already-open-tab asset checks remain required deployment evidence.

### Architecture Ratchet

The executable static-policy layer owned by dependency-cruiser, Knip, and Stylelint. Existing debt is measured as report-only evidence, while target directories and real production features promoted through the monotonic `architecture-ratchet.json` registry fail immediately on new dependency, reachability, or design-reference violations.

### Dynamic Smoke Fixture

An out-of-band data identifier or seeded data condition used to make a dynamic browser smoke route verifiable without hardcoding private or environment-specific values.

Dynamic Smoke Fixtures must be supplied through local environment variables or documented fixture setup steps, and their raw values must not be committed to repository files or generated documentation.

### Browser Smoke QA

The user-flow verification pass that exercises the app in a real browser at desktop and mobile sizes using the thread-provided QA account when authenticated data is required.

### Route Adapter

An app-owned route boundary that reads Router state, session, and URL codecs, then passes typed input and navigation commands to a screen controller without changing the public route. It is a permanent target-layer responsibility, not a page-style re-export adapter.

### Screen Controller

A route or workflow owner that coordinates URL state, server state, commands, and navigation, then passes serializable display state and callbacks to a props-only screen.

### Props-Only Screen

A presentation component that receives view state and events through props and does not fetch server data, parse route state, mutate browser storage, or import another feature's internals.

### Workflow

A cross-feature user journey, such as checkout/payment or accommodation editing, with one explicit orchestration owner and feature/domain ports instead of reciprocal feature imports.

### Session Subject

The stable authenticated-user identity used to scope private cache and browser state. A session epoch distinguishes successive login lifecycles for the same or different subject when identity is unavailable or changing.

### Browser Data Inventory

The registry at `docs/architecture/frontend-browser-data-inventory.md` that records browser-persisted and navigation data by purpose, field, privacy class, subject owner, reload need, TTL, cleanup event, artifact policy, and legacy compatibility.

### Thread-Provided QA Account

The shared test account supplied in the conversation for authenticated QA flows. Its values may be used locally for testing but must not be written into repository files or generated documentation.

### Responsive Contract

A narrow regression test that encodes a browser-discovered responsive layout invariant, such as preventing a mobile route screen from exceeding the viewport width.
