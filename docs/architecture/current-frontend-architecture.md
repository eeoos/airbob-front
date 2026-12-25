# Airbob Frontend Architecture

> Status: canonical current-state source of truth  
> Refactor starting baseline: `cfdb1e470b6fa4461f15a3472797d238d762503e` (`cfdb1e4`)
> Read-only backend contract target: `b2ec09a3cdc8cf86877edf5f222c6a5cd6c2afd1` (`b2ec09a`)
> Current migration state: app routing/session/overlay ownership, every feature-owned API/model boundary, and every current route screen are active; legacy global roots are retired; Vite owns build/dev, Vitest owns unit/integration execution, TypeScript owns explicit browser/test/tooling/Playwright environments, native flat-config ESLint owns local source feedback, Knip 6 globally blocks production-unused files/value exports/type exports/duplicate exports and proves dependency placement, and Prettier 3.9 owns formatter-scoped active-tree layout without CRA runtime or lint dependencies
> Recorded: 2026-09-01 KST

This document describes the current frontend as it evolves from the starting
baseline above. It is the only document that defines the current architecture.
The [2026-09-01 contract-alignment plan](../plans/2026-09-01-001-refactor-local-backend-contract-alignment-plan.md)
describes the target; the ownership matrix records cutover state. The
2026-08-29 overhaul plan and older freeze/plan documents are historical evidence
only.

## Scope and invariants

- The frontend is a React browser SPA backed by the existing `/api/v1` REST
  contract.
- Backend endpoints, request/response fields, cookie semantics, database, and
  server authorization are outside frontend ownership.
- Current route paths and user-visible flows remain behavior contracts during
  the remaining toolchain and design-foundation migration.
- There must be one active writer for every mutable workflow.
- A migrated slice switches to one new writer and removes the old writer in the
  same atomic cutover before the slice is considered complete. Rollback uses an
  immutable build or Git commit, never a second live source owner.
- Wishlist collection/membership create, add, remove, delete, memo-save, and
  recently-viewed removal have exactly one mutation writer under
  `src/workflows/wishlist-membership/**`; app composition may project scoped
  cache results but cannot issue a second network mutation.
- App route codecs are the durable authority for migrated route views. Wishlist,
  Search, and Accommodation Detail controllers receive decoded URL props and do
  not mirror committed route state into local durable state. Transient review
  results use an exact typed one-shot history-state codec.
- `src/workflows/booking-payment/**` is the sole quote, idempotent checkout,
  payment-attempt, hold-release, confirmation, and operation-recovery writer.
  The v2 journal and claimed callback credential authorize only their exact
  pre-Accepted phase. After HTTP 202, the credential-free operation receipt is
  the sole browser recovery authority; only its validated `SUCCEEDED` or
  `FAILED` observation is terminal.
- `src/workflows/listing-editor/**` is the sole Accommodation Editor mutation
  writer. It captures one route/session lease, shares one exact active Promise,
  journals committed phases, and locks uncertain mutations instead of blindly
  repeating a possibly committed request.
- `src/workflows/host-listing-management/**` is the sole host listing
  publish/unpublish/delete writer. Concurrent intents share the first active
  Promise, uncertain exact commands remain terminal, and a different command
  may proceed only after the active command settles.
- The payment-success credential boundary lives in the stable app-provider
  lifetime above session authentication and the keyed QueryClient subtree. It
  captures a valid Toss tuple in route-lifetime memory only and removes every
  success query from native and React Router history before session bootstrap or
  `RequireAuthenticatedRoute` may inspect the location.
- Airbnb visual redesign begins only after the architecture design-entry gate;
  it is not part of the structure migration.

## Runtime composition

```text
src/index.tsx
  ErrorBoundary
    BrowserRouter (stable across session generations)
      AppProviders
        OverlayProvider (one portal root + dialog stack)
          PaymentCallbackCredentialBoundary (scrub + short memory claim)
            SessionProvider
            useSessionController (explicit state + transitions)
            provider-local physical auth command queue
            useSessionQueryLifetime (subject/epoch generations)
            useSessionExternalSync (tab/focus/auth signals)
            SessionContext
              AuthIntentStableBoundary
                AuthIntentProvider (memory-only stable boundary)
                  AuthFeatureCommandProvider (session command injection)
                    keyed QueryClientProvider
                      App
                      U6 app route tree
                        semantic route-frame shell
                          optional header from app/header
                          one main landmark
                            lazy app route adapter
                              WishlistMembershipProvider on Search/Detail/Wishlist only
                              owned controller/screen
```

Current owners:

| Concern | Current owner | Notes |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| React root and providers | `src/index.tsx`, `src/app/providers/AppProviders.tsx` | The one React root injects the reservation session-cleanup port; `AppProviders` mounts one `OverlayProvider` around the single `SessionProvider` and no provider creates another React root. |
| Session and authentication lifetime | `src/app/session/**`, `src/features/auth/ports/sessionPort.ts`, `src/platform/session/**` | One explicit reducer owns bootstrap, authenticated revalidation, anonymous revocation, retryable errors, subject/epoch, provider-local auth command serialization, cancellation, focus/401 handling, and cross-tab invalidation. |
| Resumable authentication intent | `src/workflows/auth-intent/**`, composed by `src/app/providers/AppProviders.tsx` | A memory-only provider outside the keyed Query subtree holds only the latest validated primitive intent. Search and Accommodation adapters atomically claim it with a captured session scope; old-generation callbacks never resume Wishlist, reservation, or coupon work. |
| Server-state client | `src/app/session/SessionProvider.tsx`, `src/platform/query/createQueryClient.ts` | Each session generation receives a new QueryClient. Leaving an authenticated identity remounts the provider subtree; feature Query options carry explicit subject/epoch scopes. Outside the coupon wallet, cursor list Query options wrap their page fetch with `src/platform/query/restartOnRejectedCursor.ts`, which restarts a list once from its first page when the backend rejects the next-page cursor (400/C010) instead of leaving the list in an error state. |
| Authentication feature | `src/features/auth/{api,model,ports,ui}/**`, `src/screens/auth/**` | Login and signup routes render the owned controller/screen. Session owns login identity transitions; the feature owns signup transport and form behavior through the injected auth-command boundary. |
| Routing and shell metadata | `src/app/router/definitions.ts`, `manifest.ts`, `lazyRoutes.tsx`, `paths.ts` | Component-free policy, 15 literal lazy adapter entries, and one explicit page-layout owner per route are the active production manifest. |
| Application header | `src/app/header/**` | `Header` and `UserMenu` are app-composition owners; they consume feature public UI/ports and are injected into route frames. |
| Application shells | `src/app/shells/**` | Browse, form, transaction, editor, and bare shells own route surface, header placement, and exactly one `main`. They never impose page width or gutters; nested page structure uses ordinary labelled sections instead of a second shell abstraction. |
| Overlay runtime | `src/app/overlays/OverlayProvider.tsx`, `src/shared/ui/overlayRuntime.ts` | One app-owned `#airbob-portal-root` hosts Dialog and route Toast. Modal and local non-modal registrations share topmost Escape order; only modals lock scroll and isolate the app. Dialog owns focus containment, explicit initial focus, inactive-layer semantics, and focus-lineage restoration. |
| API transport and envelope | `src/platform/http/**` | One native browser transport and one `AppError` envelope boundary. Credentialed `fetch` owns ordinary JSON and multipart requests; progress-reporting multipart uploads alone use credentialed `XMLHttpRequest`. Feature adapters consume the boundary directly, and the browser owns every `FormData` content boundary. |
| Browser platform boundary | `src/platform/config/**`, `storage/**`, `integrations/**`, `assets/**`, `browser/**`, `session/**` | Owns public environment input, browser storage access, external SDK globals/scripts, image URL resolution, isolated new-tab navigation, exact current-history-entry validation, auth-error signaling, and the non-PII cross-tab channel. |
| Wishlist feature and workflow | `src/features/wishlist/**`, `src/workflows/wishlist-membership/**`, `src/screens/wishlist/**` | Feature-owned API/model/scoped read options feed a URL-prop-only screen controller. Search, Detail, and Wishlist lazy adapters mount one route-scoped provider inside the current QueryClient generation, so the writer is disposed on route departure without entering the initial app chunk. Its subject/epoch-fenced command runner owns collection/membership create, add, remove, delete, memo-save, and recently-viewed removal. App composition sends Search and Detail updates only to their owning scoped cache projections. |
| Search feature | `src/app/router/routes/SearchRoute.tsx`, `src/screens/search/**`, `src/features/search/**` | The app adapter alone owns codec parsing, page push, map-bounds replace, booking-safe detail URLs, auth-intent claim, and workflow composition. `SearchController` derives request/map/view state; feature-owned API/wire mappers and scoped Query options own server reads, cancellation, and stale-result fencing. `SearchScreen` is props-only. SearchBar receives a typed route port and its reducer owns draft/popover/IME interaction only. |
| Accommodation Detail and availability | `src/app/router/routes/AccommodationDetailRoute.tsx`, `src/screens/accommodation-detail/**`, `src/features/accommodations/{detail,catalog}/**` | Detail and availability are independent scoped queries. Detail content remains renderable when availability fails; quote controls fail closed and expose retry. The app adapter owns booking URL state, route/session leases, auth-intent claim, Wishlist composition, recently-viewed injection, and credential-free flow navigation. The controller starts the booking transaction only after a valid availability snapshot and explicit user action. `useAccommodationCouponCommand` owns issuance and calls `couponIssueConfirmation` within the current detail screen and session. Date changes preserve issuance and clear selection. Explicit application rechecks the owned list. Parent `accommodations/catalog` owns amenity codes/labels while detail and editor retain their context-specific glyphs. |
| Coupons | `src/features/coupons/{api,model,ports,queries,lib}/**`, `src/features/coupons/public.ts`, `CouponWalletPanel.tsx`, `CouponCard.tsx` | 숙소 상세와 예약 확인은 `public.ts`를 통해 쿠폰 API, 응답 변환, 할인 계산과 한국 시간 표시 규칙을 공유한다. 두 화면 모두 보유 쿠폰을 필터와 커서 없이 첫 페이지만 조회한다. `AccommodationDetailController`가 캠페인과 보유 쿠폰을 합쳐 예약 박스에 표시 값과 버튼 동작을 전달한다. 프로필에서는 `ProfileScreen`이 게스트 메뉴를 유지한다. `ProfileController`는 메뉴 안에서 여행 목록과 쿠폰함 중 선택한 화면만 교체한다. |
| Booking and payment transaction | `src/app/router/PaymentCallbackCredentialBoundary.tsx`, `src/app/router/routes/{AccommodationDetailRoute,ReservationConfirmRoute,PaymentSuccessRoute,PaymentFailRoute}.tsx`, `src/screens/{accommodation-detail,reservation-confirm,payment-result}/**`, `src/features/reservations/{booking,payment}/**`, `src/workflows/booking-payment/{journal,transaction,checkout}/**` | One v2 transaction performs quote → explicit checkout → payment attempt → Toss sandbox request → exact confirm → exact HTTP 202 receipt → operation polling. Before quote I/O, the route write/read-back verifies a credential-free accommodation handle; after checkout, load alone may verify a same-owner/exact-flow one-way promotion to the reservation locator. The 60-minute subject-owned journal stores immutable request identity and forward-only phases before Accepted. R021/R023 close it only after an exact guest reservation read proves a monotonic, non-payment-eligible status; the frontend never guesses the server state. The callback boundary removes query/hash/Router state before children, retains a fresh credential in memory for at most nine minutes, and candidate reconciliation claims it only for the matching subject and attempt. Only anonymous authentication rejection preserves that detour; logout, authenticated revocation and identity replacement purge it. Receipt write/read-back precedes credential/journal cleanup. A 24-hour receipt with an exact history locator is required for polling; the locator alone grants no operation read. `REQUIRES_REVIEW` remains nonterminal and keeps polling. Verified expiry shows only allowlisted identifiers and reservation/profile fallback with no backend operation request. Route-generation changes cancel old UI authority so stale polls cannot suppress or overwrite the newest operation. The fail route is presentation-only and sends no transaction command. |
| Review read and submission | `src/app/router/routes/ReviewCreateRoute.tsx`, `src/screens/review-create/**`, `src/features/reservations/{api,model,queries}/reviewableReservation*`, `src/features/reviews/**`, `src/workflows/review-submission/**` | A minimal camelCase reservation read model prevents legacy reservation DTOs from reaching the screen. One create/upload workflow makes post-create terminals irreversible, preserves real multipart `FormData`, suppresses stale navigation/publication, and terminal-locks ambiguous create outcomes rather than repeating a possible committed POST. Image-only upload failure remains typed partial success. Reviews is a strict architecture root. |
| Accommodation Editor | `src/app/router/routes/AccommodationEditRoute.tsx`, `src/screens/accommodation-edit/**`, `src/features/accommodations/listing-editor/**`, `src/workflows/listing-editor/**` | The independently ratcheted `accommodations/listing-editor` scope owns the editor API, camelCase models, ports, and scoped Query projection. The app adapter owns resource/session/route provenance and injects profile publication, Daum postcode, and image URL ports. The controller hydrates one typed workflow instance and supplies only view data and callbacks to the props-only screen. The workflow owns single-flight save/publish, stale completion fences, immediate delete reconciliation, ordered upload/update/publish phases, and terminal uncertainty locks. A changed nightly price is saved only as a whole number of at least 5,000; otherwise the controller stops the save and shows the rule. The deleted `features/accommodations/edit/**` tree and global editor API methods cannot become a second writer. |
| Profile and reservation reads | `src/app/router/routes/{ProfileRoute,ReservationDetailRoute,HostReservationDetailRoute}.tsx`, `src/screens/{profile,reservation-detail}/**`, `src/features/{profile,reservations}/**` | App codecs are the sole Profile URL authority. Controllers consume subject/epoch-scoped Query options with explicit guest/host audience keys, cancellation, camelCase models, and props-only screens. Listing editor and host actions publish through scoped Profile/reservation cache projections. The reservation detail and reviewable-reservation API adapters reject a reservation UID that is not a UUID before the request, and the screens show it as a missing reservation. |
| Host listing management | `src/workflows/host-listing-management/**`, composed by `src/app/router/routes/ProfileRoute.tsx` | One route/session-leased writer owns publish, unpublish, and delete. API success and cache-publication failure are represented separately so the UI never repeats a possibly applied exact command. |
| Legacy global roots | none | `src/{api,components,contexts,hooks,layouts,query,routes,types,utils}` are absent and executable gates prevent reintroduction. |
| Domain-free UI | `src/shared/ui/**` | Tested primitives own Dialog, Toast, DatePicker, semantic navigation/action cards, `ImageWithFallback`, loading/empty/retryable/terminal state recipes, shared non-modal overlay registration, a typed `Icon`/glyph registry, and `PageContainer`. `PageContainer` alone owns the `edge`, `full`, `wide`, `content`, and `narrow` page width/gutter recipes. Maps HTML fallback remains a separate escaped vendor adapter rather than a React primitive. |
| Shared styling and brand assets | `src/shared/styles/**`, `src/shared/assets/**` | Global CSS imports primitive, semantic, then component tokens in one explicit order. The pure responsive policy and custom-media manifest agree at every named boundary, production styles consume all seven aliases, Vite resolves them with `preserve: false`, and an executable ratchet holds raw width queries at zero. `runtimeDesignTokens.ts` is the pure typed owner for SVG/vendor values that cannot consume the CSS cascade; it reads no DOM/CSSOM, and shared/screens may not acquire a platform runtime-token reader. The two exact Google InfoWindow adapters remain separately inventoried exceptions because they write SDK-owned inline HTML/DOM styles. The production wordmark is manifest-owned and public PWA icons use real Airbob artwork. |
| Build, development, and static deployment | `vite.config.ts`, root `index.html`, `vercel.json` | Vite 8 is the sole `dev`/`build`/`preview` owner on Node.js 26.x and retains `build/`, `build/static/`, the `/api` development proxy, CSS Modules, custom-media transforms, public assets, production JavaScript source maps, development CSS source maps, and route-level lazy chunks. The supported browser floor is Vite 8's pinned `baseline-widely-available` target (Chrome/Edge 111, Firefox 114, Safari/iOS 16.4); the old dynamic CRA Browserslist query is removed rather than implying a legacy bundle. Native ESM TypeScript config is checked by its own Node-only compiler project and exercised through Vite's resolver, ESLint, Knip, and hostile production builds. Vercel checks real files before the SPA fallback, serves hashed `/static/*` assets with immutable caching, and forces `index.html` to revalidate. |
| Compiler environments | `tsconfig.json`, `tsconfig.test.json`, `tsconfig.tooling.json`, `tsconfig.e2e.json` | TypeScript 5.9 gives production source only DOM/Vite types and separately grants Vitest, Node tooling, and Playwright their exact globals. `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `noUncheckedSideEffectImports`, and `erasableSyntaxOnly` are blocking. A local ambient declaration in the environment adapter exposes only the five compile-time properties that Vite explicitly substitutes; Node types never enter the browser project. |
| Local source lint environments | `eslint.config.mjs`, `tests/architecture/verify-eslint-config.mjs` | ESLint 9.39 uses native flat config and current TypeScript, React, stable Hooks, accessibility, Vitest, Testing Library, jest-dom, and Playwright plugins. Browser, Vitest/DOM/Node, Playwright/Node, ESM Node, and CommonJS Node scopes receive distinct globals; Jest globals and CRA presets are absent. Local binding/import feedback and executable process/storage/SDK/script/native-HTTP capability restrictions remain ESLint-owned, while import direction/cycles, production reachability/dependency declarations, and CSS policy remain exclusively dependency-cruiser, Knip, and Stylelint owned. Retired Axios imports and direct `fetch`/`XMLHttpRequest` use outside `src/platform/http/**` are executable failures. Unused disable directives and unused inline configs are errors; active suppressions require a narrow, reviewable reason. React Compiler-only ref/effect/memo adoption rules are explicitly outside this cutover so they cannot silently force semantic rewrites of established overlay/session/payment runtimes. |
| Mechanical formatting | `.prettierrc.json`, `.editorconfig`, `.prettierignore`, `tests/architecture/verify-prettier-config.mjs` | Prettier 3.9 is the sole layout owner for active source, tests, configuration, and compact current documentation. EditorConfig fixes UTF-8, LF, final newlines, and two-space indentation. This registry, the browser-data inventory, and the ownership matrix retain compact hand-maintained tables to avoid whole-row churn; generated build/test artifacts, npm's lockfile, local tool state, binary assets, archived docs, and historical superpowers plans are also outside Prettier ownership. `format:check` is part of the canonical architecture gate. |
| Unit and integration tests | `vitest.config.ts`, `src/test/setup.ts`, colocated `*.test.*` and `*.spec.*` files | Vitest 4 and jsdom share the Vite module graph, run files with one worker and ordered hooks, expose Vitest globals with explicit TypeScript/ESLint ownership, and use non-scoped CSS Module names only inside tests. The setup owns jest-dom matchers and portal cleanup; native `fetch`/`XMLHttpRequest` behavior and React Router use real browser/package contracts rather than virtual production-module shims. Vite's test mode performs no browser-public environment substitution. `npm run test:ci:no-cache` is the current evidence and enforces coverage floors of 87/79/89/89 for statements/branches/functions/lines without duplicating volatile suite counts here. `react-scripts`, `@types/jest`, global Jest aliases, virtual real-module mocks, and `requireActual` shims are absent. |
| Browser smoke | `scripts/smoke/frontend-smoke.mjs` | Live backend, browser, credentials, and stable IDs are external prerequisites. |
| Deterministic browser characterization | `playwright.config.ts`, `tests/e2e/**` | Loopback production app plus an exact synthetic HTTPS `.invalid` API origin, synthetic session/API fixtures, and default-deny network. |
| Static architecture gates | `.dependency-cruiser.cjs`, `knip.json`, `stylelint.config.mjs`, `architecture-ratchet.json` | The production graph and Knip reachability/export surface are globally strict. The feature registry remains the monotonic owner for migrated dependency/style policy while measured legacy CSS debt stays visible. |

## Route inventory

`src/app/router/definitions.ts` owns route policy and
`src/app/router/lazyRoutes.tsx` owns the exhaustive direct lazy adapter mapping.
`src/app/router/RequireAuthenticatedRoute.tsx` owns protected-route state and
safe return targets. Every route adapter delegates to an app/screen-owned body;
there is no legacy route manifest, path/query copy, layout, or route body.

| ID | Path | Auth | Shell | Active adapter | Active body |
| ----------------------- | -------------------------------------------- | --------- | -------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| home | `/` | public | browse | `app/router/routes/HomeRoute.tsx` | `screens/home/HomeScreen.tsx` |
| search | `/search` | public | browse/search header | `app/router/routes/SearchRoute.tsx` | `screens/search/SearchController.tsx` → `SearchScreen.tsx` |
| accommodation-detail | `/accommodations/:id` | public | browse | `app/router/routes/AccommodationDetailRoute.tsx` | `screens/accommodation-detail/AccommodationDetailController.tsx` → `AccommodationDetailScreen.tsx` |
| accommodation-confirm | `/accommodations/:id/confirm` | protected | transaction | `app/router/routes/ReservationConfirmRoute.tsx` | `screens/reservation-confirm/ReservationReviewController.tsx` → `ReservationReviewScreen.tsx` (unheld); `ReservationConfirmController.tsx` → `ReservationConfirmScreen.tsx` (held/payment recovery) |
| accommodation-edit | `/accommodations/:id/edit` | protected | editor | `app/router/routes/AccommodationEditRoute.tsx` | `screens/accommodation-edit/AccommodationEditController.tsx` → `AccommodationEditScreen.tsx` |
| wishlist | `/wishlist` | protected | browse | `app/router/routes/WishlistRoute.tsx` | `screens/wishlist/WishlistController.tsx` |
| profile | `/profile` | protected | browse | `app/router/routes/ProfileRoute.tsx` | `screens/profile/ProfileController.tsx` → `ProfileScreen.tsx` |
| host-reservation-detail | `/profile/host/reservations/:reservationUid` | protected | transaction | `app/router/routes/HostReservationDetailRoute.tsx` | `screens/reservation-detail/ReservationDetailController.tsx` → `ReservationDetailScreen.tsx` |
| reservation-detail | `/reservations/:reservationUid` | protected | transaction | `app/router/routes/ReservationDetailRoute.tsx` | `screens/reservation-detail/ReservationDetailController.tsx` → `ReservationDetailScreen.tsx` |
| reservation-review | `/reservations/:reservationUid/review` | protected | form | `app/router/routes/ReviewCreateRoute.tsx` | `screens/review-create/ReviewCreateController.tsx` → `ReviewCreateScreen.tsx` |
| payment-success | `/reservations/:reservationUid/success` | protected | transaction | `app/router/routes/PaymentSuccessRoute.tsx` | `screens/payment-result/PaymentResultController.tsx` → `PaymentResultScreen.tsx` |
| payment-fail | `/reservations/:reservationUid/fail` | protected | transaction | `app/router/routes/PaymentFailRoute.tsx` | `screens/payment-result/PaymentResultController.tsx` → `PaymentResultScreen.tsx` |
| login | `/login` | public | form/hidden header | `app/router/routes/LoginRoute.tsx` | `screens/auth/AuthController.tsx` |
| signup | `/signup` | public | form/hidden header | `app/router/routes/SignupRoute.tsx` | `screens/auth/AuthController.tsx` |
| not-found | `*` | public | bare/hidden header | `app/router/routes/NotFoundRoute.tsx` | `screens/not-found/NotFoundScreen.tsx` |

Page width and gutter ownership is independently recorded in each route
definition and enforced against production screen sources:

| Owner | Routes | Contract |
| --- | --- | --- |
| `PageContainer edge` | home | Unbounded, zero-gutter page surface |
| `PageContainer full` | accommodation detail, profile | 1760px cap, zero page gutter; section-local spacing remains inside owned view sections |
| `PageContainer wide` | wishlist | 1400px content cap with the preserved 64px → 48px → 24px gutter reflow |
| `PageContainer content` | accommodation confirm, host reservation detail | 1200px content cap with 24px → 16px gutters |
| `PageContainer narrow` | reservation review, payment success/fail, login/signup, not-found | 800px content cap with the preserved 24px gutter; narrower cards remain content-local |
| Explicit viewport exception | search, accommodation editor, guest reservation detail | These three surfaces own map/sheet, wizard, or split-pane viewport scrolling and must not be wrapped by a constraining page container |

All 15 entries are lazy. Each is a literal import and remains a separate
route-level adapter entry. `src/app/header/**` owns Header/UserMenu composition, while
`src/app/shells/**` owns route framing and the sole `main` landmark contract.
The retired legacy source roots are absent from src.

## Current state ownership

| State | Current authority | Current synchronization |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Route path and builder | `src/app/router/paths.ts` | Every route and card URL is built through `routeTo`; no second path table exists. |
| Route query shape | `src/app/router/codecs/**` | Canonical parse/serialize contracts exist at the app boundary. Login return, Wishlist, Search, Profile, Accommodation booking, typed review completion, Payment Success callback, and Payment Fail reason consume them now. Profile direct loads and back/forward navigation derive their view directly from the codec without mirrored durable state. Before authentication renders, the payment credential boundary parses the external tuple, replace-scrubs native history, synchronizes React Router with null state, and retains the claim in memory only. The success adapter delegates exact claim/replay policy to the booking-payment workflow; the fail route serializes only a typed reason. |
| Search state | App `searchCodec` output, feature Query state, SearchBar interaction reducer, bottom-sheet state, and map instance refs | The URL is the committed destination/date/guest/bounds/page authority. Query owns result/loading/error/cancellation, the reducer owns input draft/active overlay/IME state only, and map/SDK objects remain integration-local and disposable. |
| Wishlist route view | `wishlistCodec` output passed by the app adapter | The URL is the sole durable view authority; `WishlistController` derives index/detail/recently-viewed state without mirroring it into React state. |
| Profile route view | App `profileCodec` output passed by the app adapter | The URL is the sole durable guest/host tab and filter authority; the controller owns only transient sort, dialog, pending, and dismissed-error state. |
| Server resources | Session generation QueryClient plus feature-owned TanStack Query options | U5 physically replaces and clears the client at an identity boundary. Wishlist, Search, Accommodation Detail, Coupons, Reviews, Profile host listings, and guest/host reservation reads include subject/epoch keys/meta and forward cancellation. Guest/host audience and filter identity are explicit key inputs, and app composition reconciles only the captured scope through owning projections. |
| Viewer identity | `SessionProvider` explicit reducer state | A non-PII subject and monotonic epoch define identity lifetime. Consumers use `useSession` or narrow injected feature-command ports; no mirrored auth context exists. |
| Pre-Accepted booking recovery | `airbob:booking-payment-v2:journal` plus an exact credential-free flow reference in `history.state` | One subject-owned v2 journal keeps quote, exact checkout request and idempotency key, Ready, attempt, and pre-confirm release/confirm phases for at most 60 minutes; after checkout it is additionally bounded by the relevant HOLD or attempt deadline. Quote usability has no five-minute deadline and is revalidated by checkout. Full-record expected-phase replacement preserves immutable groups. An explicit compare-and-replace may revise only an unsubmitted `quoted` record; prepared and submitted checkout groups remain immutable. Reload must join subject, cryptographic runtime lease, flow ID, route locator, phase, TTL, and exact tuple before any command. Customer name/email and paymentKey never enter the journal. |
| Callback credential and confirm dedupe | stable-lifetime pre-auth memory claim plus `airbob:booking-payment-v2:callback-credential` | The boundary scrubs the external URL before session/auth children. Matching candidate identity and attempt data may persist the exact callback credential in one same-tab slot until the earlier of nine minutes from first capture or hold expiry. `confirm-submitting` is durable before the exact four-field POST. Network ambiguity preserves the credential for exact replay only while the receipt slot is proven absent; a present or opaque receipt barrier forbids confirm. |
| Post-Accepted payment recovery | `airbob:booking-payment-v2:operation-receipt` plus an exact credential-free operation reference in `history.state` | Only an exact HTTP 202 with a validated body is written and read back before lower authority is removed; 200/201 are rejected. The receipt alone authorizes operation GET and monotonic observation replacement for up to 24 hours. Polling clamps server hints to 2–30 seconds, treats network failure as retryable, keeps `REQUIRES_REVIEW` unresolved, and acknowledges/cleans receipt-last only after a persisted `SUCCEEDED` or `FAILED` result is published. Exact verified expiry performs receipt-last cleanup, renders allowlisted reservation/operation identifiers and converges to reservation detail without re-confirm, retry or guessed operation lookup. |
| Cross-tab session signal | `src/platform/session/sessionBroadcast.ts` | A same-origin BroadcastChannel exchanges only an exact non-PII transition envelope and drives invalidate-before-revalidate handling. |
| Accommodation editor | One `listing-editor` workflow instance with an explicit state machine, operation journal, committed baseline revision, and route/session lease | The app route composes external ports; the controller owns React view derivation; the workflow serializes delete/save/publish commands, rejects stale completions, and exposes typed hydration, retryable, denied, invalid, and uncertainty-locked terminals. |
| Ephemeral UI | Component-local state plus the app overlay stack | Popovers, hover, menu and dialog-open state stay with their interaction owner. Overlay ordering, topmost dismissal, focus restoration, and scroll locking are memory-only app runtime concerns. |

Detailed browser persistence and privacy properties are recorded in
[`frontend-browser-data-inventory.md`](./frontend-browser-data-inventory.md).

### 프로필 쿠폰함

`profileCodec`이 주소에서 게스트 탭을 읽는다. `ProfileRoute`는
`/profile?mode=guest&tab=coupons`를 보유 쿠폰(`filterType=CURRENT`)으로,
`/profile?mode=guest&tab=coupons-history`를 사용 완료·만료(`filterType=HISTORY`)로 연결한다.
`CouponWalletController`가 `useCouponWallet`로 조회하고 `CouponWalletPanel`에 결과와 조작을 전달한다.
쿠폰함에서는 여행 목록을 요청하지 않는다. 발급과 수동 적용은 기존 예약 흐름에 남는다.

`src/features/coupons/queries/useCouponWallet.ts`는 회원과 로그인 세대, 탭, 페이지 크기별로
조회 결과를 메모리에 둔다. `getWalletPage`는 서버가 상태를 먼저 거른 목록을 20장씩 받는다.
목록 끝이 가까워지면 `CouponWalletPanel`이 다음 위치를 가리키는 커서로 이어 읽기를 요청한다.
일반적인 추가 조회 실패는 같은 커서로 재시도한다. `400/C010`이면 첫 페이지를 한 번 자동으로
다시 읽고, 새 커서도 거절되면 멈춘다. 수동 새로고침과 자동 복구는 첫 페이지 조회가 성공할 때만
목록과 커서를 교체한다. 실패하면 기존 카드를 유지하고 첫 페이지 재시도를 제공한다.
연결이 끊겨도 요청을 일시 정지하지 않고 실패를 알린다. 새로고침 실패는 상단 버튼 근처에서,
이어 읽기와 커서 복구 실패는 카드 아래에서 다시 시도한다.

## Editable booking review

Accommodation Detail creates a non-holding quote and immediately opens the existing
`/accommodations/:id/confirm` route. The review and final confirmation views permit
date, guest and coupon edits. Each saved edit requests a fresh server quote.
If the draft includes a coupon, `ReservationReviewController` first reloads the
member's coupons and checks the server status and discount for the edited stay.
An unsuccessful edit preserves the last accepted terms and price. Only the final
confirmation action calls idempotent checkout and, for a payable reservation,
opens the existing Toss card-payment flow. A zero-amount quote still requires that
explicit final action.

The route uses a compact header, a desktop summary column and mobile fixed actions
with shared Dialog/DatePicker editors. There is no host-message step. Live handle
publication retains the controller's current transition; reload joins the exact
journal and history reference without automatically opening Toss. The quote has
no fixed usability deadline; checkout revalidates current pricing,
coupon conditions and inventory. Browser recovery retains a flow for at most
60 minutes, independently of quote validity. A review whose local record has
expired can request a fresh quote without acquiring inventory. Legacy v2 journals
are normalized by removing only the former quote expiry field: unsubmitted
quotes use the existing browser retention limit, while payment identities and
post-checkout deadlines are preserved. Backend inventory ownership and the
15-minute checkout HOLD remain unchanged.

## Session and Query lifetime

- The session reducer distinguishes bootstrap/external/identity checking,
  authenticated idle/revalidating/revalidation-error, anonymous
  revocation-verified/unverified, and retryable bootstrap error states. Stale
  completions are rejected by operation ID and epoch.
- `/me` receives the active `AbortSignal`. Login/logout callers are cancelled
  logically when superseded, but a started cookie-mutating transport is not
  aborted: the provider-local queue holds its physical lane until that Promise
  settles, so a later login/logout cannot overtake it and queues never leak
  across provider instances. Login fences the old identity before sending the
  command and both success and failure converge through a fresh `/me` probe.
- A network/timeout rejection cannot prove when the backend finished mutating
  its cookie. Frontend recovery therefore fences, re-probes, and uses paired
  cross-tab/focus recovery; absolute latest-command ordering would require a
  backend idempotency or sequence contract and is outside the frontend-only
  migration authority.
- An identity boundary advances the epoch, quarantines and clears the previous
  QueryClient, reconciles the exact v2 journal/credential/receipt owner, and
  creates a new subject/epoch/runtime-lease generation before publishing the
  next viewer. Generic probes purge only retired v1 prefixes and preserve v2
  until the candidate subject is known; verified logout, revocation, or a
  different subject uses ordered credential → journal → receipt-last cleanup.
  A fresh scrubbed callback also preserves v2 through the anonymous login
  detour. Unknown/newer state or any unverifiable removal keeps publication
  fail-closed. When an authenticated identity is fenced, a generation key
  remounts the QueryClient subtree so late mutation callbacks from the old tree
  cannot write into the new viewer's client. When no authenticated identity is
  present, the anonymous/error client is instead cancelled, cleared, and
  re-scoped in place; a failed login can therefore retain its modal intent,
  inputs, and exact error. A successful viewer probe replaces and remounts that
  client only after payment reconciliation completes. Any storage or verification
  failure is propagated and leaves the session transition fail-closed instead of
  publishing a new identity over residual payment state.
- `BrowserRouter` and the memory-only auth-intent provider live outside the
  keyed Query generation. An anonymous action registers one immutable,
  primitive-only latest attempt with its exact location key/path. Login failure
  preserves that attempt and its modal form; route departure, modal cancel,
  logout, revocation, or an owning authenticated identity departure clears it.
  After login, the new route adapter atomically claims the attempt together with
  an authenticated subject/epoch scope. Search wishlist and accommodation
  wishlist/reservation/coupon continuations revalidate resource and input data,
  execute at most once, and reject stale session completions before UI,
  storage, cache, error, or navigation publication. No callback, Promise,
  credential, viewer data, or browser-persisted record enters the intent.
- Local logout becomes anonymous immediately. A failed server logout remains
  `revocation: unverified`, retains a safe `AppError`, and renders a security
  notice with a retry action; it never restores the local viewer. The frontend
  does not inspect or delete the backend session cookie.
- Cross-tab messages have exactly `version`, `type`, random tab `sourceId`,
  monotonic `sequence`, and `phase: invalidate|revalidate`. Viewer ID, subject,
  epoch, email, cookie, and credentials never enter the BroadcastChannel
  payload. Same-source, malformed, duplicated, and out-of-order messages are
  ignored. If a newer transition or unrelated 401 arrives during an external
  `/me` probe, that probe is aborted and one fresh checking boundary/probe is
  replayed after the current verification releases.
- The former feature session hook/lifecycle and global Query roots are deleted.
  `SessionProvider` plus `createQueryClient` are the only client-lifetime owners.

The U5 generation boundary is the physical owner for every feature Query. Each
feature now supplies scoped keys/meta, cancellation, read adapters, and narrow
cache projections. Wishlist, Search, Accommodation Detail, Coupons, Reviews,
booking-payment, Accommodation Editor, Profile, and guest/host reservation reads
capture explicit subject/epoch/resource identity. Every command workflow checks
its route/session lease before UI, cache, storage, or navigation publication.
There is no production `userScopedQueryRoots` registry, singleton QueryClient,
function-identity scope inference, global Query facade, or rollback reader.

## API and external integrations

### API boundary

- `src/platform/http/clientCore.ts` owns the transport factory and native
  request mechanics. The thin `src/platform/http/client.ts` browser adapter
  injects the public API base URL, `fetch`, and `XMLHttpRequest`, and exposes the
  only production singleton. Ordinary requests use credentialed `fetch`;
  multipart uploads that report progress alone use credentialed
  `XMLHttpRequest`. Feature API adapters import the singleton boundary directly.
- `src/platform/http/envelope.ts` and `errors.ts` own the migrated
  `AppError` boundary. Raw browser transport failures do not cross into features,
  screens, or application composition.
- Auth, Wishlist, Search, Accommodation Detail, Coupons, Accommodation Editor,
  Profile host listings, reservation reads/create/payment, and Review methods, wire types, and
  mappers are owned by
  `src/features/auth/{api,model}/**`,
  `src/features/wishlist/{api,model}/**`,
  `src/features/search/{api,model}/**`,
  `src/features/accommodations/detail/{api,model}/**`,
  `src/features/coupons/{api,model,ports}/**`,
  `src/features/accommodations/listing-editor/**`,
  `src/features/reservations/{api,model}/**`,
  `src/features/reservations/payment/{api,model,ports}/**`, and
  `src/features/reviews/{api,model}/**`. The global API and DTO roots are
  deleted. Host listing commands use the parent-owned
  `src/features/accommodations/api/hostListingActionsApi.ts` transport only
  through the host-listing-management workflow and never import the nested
  editor owner.
- UI components and route containers are kept away from direct API and wire-DTO
  imports by dependency-cruiser rules with failing fixtures.
- Wire payload fields are TypeScript types; arbitrary domain payloads are not
  runtime-decoded today.

### External browser contracts

| Integration | Current owner | Runtime form |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Google Maps/Places | `src/platform/integrations/{googleMaps,googlePlaces,useGoogleMapsScript}.ts` plus Search-owned Places hook | Exact HTTPS singleton loader, typed terminal states, validated runtime access, lazy Places activation, and bounded SDK/DOM resource cleanup. The unused global hook facades are deleted. |
| Daum postcode | `src/platform/integrations/daumPostcode.ts`, injected into the editor by `src/app/router/routes/AccommodationEditRoute.tsx` | Lazy exact HTTPS loader, callback validation, and abortable open operation; the props-only screen never imports the browser integration. |
| Toss Payments | `src/platform/integrations/tossPaymentsV2.ts`, adapted by `src/workflows/booking-payment/checkout/paymentGateway.ts` | Pinned official npm SDK v2 initializes the direct payment window with `ANONYMOUS` and maps `CARD`/`KRW`. A route-owned lease reuses and disposes the client. Order ID, customer fields, URLs, and paid amount are validated before provider I/O; backend-authoritative `orderName` is nonblank/bounded and forwarded byte-for-byte. The retired v1 source and writer are absent. No pre-v2 build is a compatible rollback for the active journal, so the first cutover is fail-closed/roll-forward until a verified v2 revision exists. |
| CloudFront images | `src/platform/assets/imageUrl.ts` | Validated HTTPS asset host; consumers import the platform owner or receive a narrow injected resolver. |
| Environment | `src/platform/config/env.ts`, `publicRuntimeConfigCore.ts`, `publicRuntimeConfig.ts`, `vite.config.ts`, `scripts/architecture/validate-public-build-env.mjs` | `publicRuntimeConfigCore.ts` owns pure validation and config creation from an injected browser-environment value. The thin `publicRuntimeConfig.ts` browser adapter reads mode plus four explicitly mapped browser-public values while preserving the existing `REACT_APP_*` deployment names. Vite consumes validated build-only `PUBLIC_URL` as its asset base; preflight permits only empty, single-slash root-relative, or absolute HTTPS asset bases with percent-free safe paths. Runtime and build validation reject percent encoding and server-secret key shapes in every public exposure; Google Maps also uses a browser-key-safe character set. |

`src/platform/storage/sessionStorageDriverCore.ts` owns the injectable storage
driver factory, while `bookingPaymentStorageDriver.ts` is the thin production
adapter. Booking-payment owns exactly three v2 slots: journal, callback
credential, and operation receipt. Every slot has an exact purpose/version,
privacy classification, subject, hard TTL, field allowlist, and verified
write/remove contract. Candidate reconciliation recognizes only those keys,
preserves unknown/newer state as a blocking barrier, and never discovers a flow
by owner alone. Pre-v2 values have no reader or migration path; exact retired
prefixes are purge-only cleanup inputs.

## Current dependency boundaries

Feature ownership boundaries are closed. Production contains no feature-owned
`appShell.ts` or `publicCache.ts` files, and dependency-cruiser rejects every
feature-to-peer production import regardless of its filename. Cross-feature
composition belongs to app adapters, screen controllers and workflows consuming
feature-owned public ports and scoped cache projections.

The former AuthContext-owned `auth -> reservations` cleanup edge is gone. The
app root now composes the session owner with the reservation cleanup public port
without making either feature own the other.

Consequences:

- Search and Accommodation Detail receive Wishlist commands at app composition
  and own their cache projections; neither screen imports a private peer surface.
- The former Accommodation/Review and Accommodation Editor/Profile feature
  cycles and the Detail compatibility
  projection are deleted. Reviews is a strict migrated feature root, while
  Accommodation Detail and Accommodation Editor are independently enforced as
  the nested `accommodations/detail` and `accommodations/listing-editor`
  ownership scopes. The editor publishes reconciled listing results to Profile
  only through an app-injected public port.
- `src/app/header/**` imports Search only through `features/search/ui/**`, Auth through its
  public surface, and accommodation draft creation through a narrow port; it no
  longer pulls the accommodation action modal through a broad app-shell seam.
- Every top-level and declared nested feature scope has no feature-peer imports,
  and the current source graph is acyclic with no dependency warnings or errors.
- The active `src/app/shells/ShellFrame.tsx` is the sole production `main` owner.

The architecture registry supplies executable ownership for this graph. Every
discovered top-level and declared nested feature scope is in the migrated registry;
feature-to-peer imports and reintroduced global API/DTO roots fail fixtures.
Global strict-production Knip reachability/export enforcement, global
full-development and strict-production dependency classification, strict
Stylelint, architecture tools, strict ESLint, typecheck, and deterministic
interaction/browser coverage pass. Production-unused files, value exports, type
exports, and duplicate exports are all zero without a target preprocessor,
per-file ignore, artificial entry, or test-only production consumer.
`architecture-ratchet.json` promotes a feature scope to strict
dependency and style enforcement in its cutover commit; it does not narrow the
global Knip gate. The registry rejects missing/test-only roots and live
downgrades against the PR base;
JavaScript, JSX, and MJS share the same strict lint/reachability coverage as
TypeScript, including production `.web.mjs` modules through the `.mjs` suffix.
Unused, unlisted, or misclassified runtime/development packages are globally
blocking without a historical baseline. New or renamed feature roots must enter the
registry atomically, and current discovery must equal the registry in both
directions; parent features cannot borrow nested-feature source to pass
promotion. Knip's source coverage and error-level rules are canonical, and this
private app forbids optional/peer runtime dependency sections and install-graph
redirection. Dependency declarations use registry semver only; aliases,
tags, URLs, local paths, and Git specs are rejected. Feature ownership also
rejects symbolic links, so a renamed slice cannot escape strict promotion by
aliasing its old implementation.

The hostile production-build verifier measures the Vite initial JavaScript graph
as the entry plus every document module-preload rather than reporting only the
smaller-looking `index-*` file. Retiring Axios in favor of the native platform
transport reduces that graph without changing the API contract. Root
`frontend-bundle-budgets.json` is the single executable source for the initial
graph and lazy-route budgets; the verifier prints current measurements and
fails any overage. The same command verifies every registered lazy route's
incremental static-import graph and its JavaScript source map, rejects unresolved
custom-media syntax, and scans built JavaScript/maps for forbidden public-config
canaries. Vite 8 does not emit separate production CSS map assets in this
pipeline, so the contract states that limitation instead of claiming nonexistent
parity. The executable final budget, rather than this measured snapshot, remains
the blocking source of truth.

### Static deployment and rollback contract

- The checked-in Vercel configuration runs the canonical build and deploys
  `build/`. Its SPA rewrite is evaluated after the deployment filesystem, so
  public files and hashed `/static/*` chunks are never replaced by `index.html`.
- Hashed files use `Cache-Control: public, max-age=31536000, immutable` and
  `index.html` uses `public, max-age=0, must-revalidate`. A fresh document
  therefore receives current chunk references while content-addressed assets
  may be cached safely.
- Keep the last known-good commit-specific deployment and its Git identity.
  Rollback restores that immutable deployment/alias as one unit; do not combine
  HTML from one deployment with chunks from another or rebuild an old commit
  under a new, unrecorded environment.
- Vercel's retained deployment URL proves that the old build can still serve
  its own assets, but a plain Vite SPA does not by itself pin an already-open
  production-alias tab to that deployment. The pre-opened-tab lazy-chunk check,
  Preview deep links, OCI, and Toss sandbox remain live deployment evidence and
  remain explicitly deferred until the deployment prerequisites are verified.

## User flows that must survive cutover

- Protected route to login and back to the original pathname, query, and hash.
- Search direct load, refresh, pagination, map bounds, and browser history.
- Wishlist membership agreement across search, accommodation detail, recently
  viewed, and wishlist screens.
- Anonymous wishlist or booking intent resumed after successful login.
- Accommodation detail and independent availability to quote, explicit checkout,
  complimentary completion, or paid hold.
- Payment-attempt replay, same-attempt Toss retry, explicit pre-confirm hold
  release, and no automatic provider launch after reload.
- Callback scrub/login claim, exact confirm, 202 receipt persistence, bounded
  polling, review recovery, terminal cache publication, and receipt-last cleanup.
- Retryable transport ambiguity never becomes a false payment success/failure or
  a second checkout/confirm mutation.
- Review creation with image-upload partial failure.
- Accommodation draft hydration, image reconciliation, save, and publish order.
- Profile guest/host modes, filters, and wishlist views restored from their URLs.
- Guest and host reservation list/detail navigation, pagination, status display,
  cancellation/review actions, and host listing publish/unpublish/delete flows.

## Deferred evidence and next owner

This table is architectural scope, not implementation progress. Active cutover
status lives in [`frontend-ownership-matrix.md`](./frontend-ownership-matrix.md).

| Delta | Owner/status |
| --- | --- |
| Repeatable real local-backend core mutation evidence | U12 is `BLOCKED / UNVERIFIED`: infrastructure and the backend are running with `local-benchmark`, and reset ownership is confirmed. However, the restored DB has no inventory or active coupons and no executable backend-owned business-fixture reset procedure exposes paid slots 1–3 or a complimentary slot. `local-core` must be recorded separately from Toss. |
| Local Toss sandbox evidence | U12 is `BLOCKED / UNVERIFIED`: run only after `local-core` passes, with browser-public and server credentials kept in their owning processes, a slot-scoped confirm-failure profile, full messaging readiness, and a distinct `local-toss-sandbox` result. |
| Vercel→OCI credential/CORS/Origin, Maps production key, AWS performance | Separate deployment/infrastructure gates; local proxy success is not evidence. |
| Airbnb visual styling | A later design plan. The transaction, screen, image/state, amenity, page-container, responsive, and runtime-token boundaries are the design-entry baseline. |

## Verification contracts

Current local and CI commands are defined in `package.json` and
`.github/workflows/frontend.yml`:

- `npm run typecheck`
- `npm run test:ci:no-cache`
- `npm run lint:strict`
- `npm run build`
- `npm run test:public-config-build`
- `npm run test:e2e:artifact-policy`
- `npm run typecheck:e2e`
- `npm run test:e2e:characterization`
- `npm run lint:e2e`
- `npm run test:architecture-rules`
- `npm run lint:architecture`
- `npm run lint:dead-code`
- `npm run lint:dependencies`
- `npm run lint:styles`
- `npm run format:check`
- `npm run audit:production`
- `npm run verify:architecture`
- `npm run report:architecture`
- `npm run verify:structure`
- `npm run verify:browser`
- `npm run verify:pre-redesign`
- `npm run verify:design-ready`
- `npm run test:local:preflight`
- `npm run test:local:core`
- `npm run verify:local:core`
- `npm run test:local:toss`
- `npm run verify:local:toss`
- `npm run verify:local-integration`
- `npm run smoke:frontend:preflight`
- `npm run verify:live-integration`

The deterministic browser suite proves the current synthetic flow matrix; it
does not prove a live backend, Google Maps, Toss sandbox, or seeded dynamic-route
behavior. `verify:design-ready` and `verify:pre-redesign` are the same offline
design-entry gate. The local commands use the Vite proxy and require
`AIRBOB_LOCAL_MUTATION_PROFILE=disposable` plus the exact non-secret
`AIRBOB_LOCAL_DATA_OWNERSHIP_PROFILE=backend-owned-disposable` attestation, a
fresh authorization timestamp, and safe backend revision/reset
owner/procedure labels. Those labels make a run inspectable but do not replace
out-of-band authority or post-run cleanup.
Automated preflight verifies allowlisted, non-overlapping fixture shapes,
inventory readiness, dependency ports, the accommodation search alias and the
Debezium connector/task state. The backend owner still owns the reset procedure
and its execution. The project-aware runner emits one sanitized `result.json`
per project and forces `local-core` before Toss with one run identity. It
requires a clean committed frontend state, re-reads that state between stages,
and the browser global setup independently blocks a direct or mismatched Toss
project unless the same-run core PASS manifest matches both frontend and backend
revision.
Assertion success remains `BLOCKED_UNVERIFIED` while cleanup is
`EXTERNAL_RESET_REQUIRED`. `local-core` proves auth/core API/hold behavior;
`local-toss-sandbox` separately proves provider callback, confirm and bounded
messaging terminal behavior. `verify:live-integration` remains separate; local
proxy success does not prove Vercel/OCI credentialed CORS, Origin/CSRF rejection,
production Maps, cross-device behavior, or AWS performance.

The v2 writer cut over at `bf78544`; `42bda80` is the first post-cutover
verification checkpoint. `ac50110` removes real-time drift from the two exact
operation-polling clock boundaries, and the canonical offline design-entry gate
is green on that checkpoint plus the matching architecture/evidence documents.
A pre-v2 build is not a safe rollback target once v2 browser records exist.

## Document authority

| Document | Authority |
| ------------------------------------------- | ------------------------------------------------------------------------------------ |
| This document | Current production architecture and unresolved delta. |
| `frontend-ownership-matrix.md` | Mutable cutover owner registry. |
| `frontend-migration-rules.md` | Execution rules for every migration slice. |
| `frontend-browser-data-inventory.md` | Browser persistence, ownership, PII, TTL, and cleanup inventory. |
| `tests/architecture/dependency-rules.md` | Executable static-rule owners, global production reachability/export policy, strict feature promotion, and tool transition. |
| `docs/plans/2026-09-01-001-refactor-local-backend-contract-alignment-plan.md` | Active target architecture and implementation units. |
| `docs/qa/2026-09-01-frontend-architecture-independent-read-only-reaudit.md` | Current independent audit evidence for the frontend/backend revisions above. |
| `docs/plans/2026-08-29-001-refactor-frontend-architecture-overhaul-plan.md` | Superseded historical plan; not executable. |
| `docs/qa/frontend-architecture-smoke.ko.md` | Separate local-core, local Toss sandbox, and deployment-live runbook. |
| `docs/qa/2026-09-02-u12-local-integration-evidence.md` | Redacted U12 prerequisite/status record and per-run evidence template. |
| `frontend-architecture-freeze.ko.md` | Superseded July snapshot. |
| `frontend-structure-refactor.md` | Superseded July outcome record. |
| `docs/superpowers/plans/**` | Superseded historical plans; not executable. |

When documents disagree about the current frontend, this document wins. When
the production graph changes, update this document and the ownership matrix in
the same migration unit.
