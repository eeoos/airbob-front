# Frontend Payment SDK Release Runbook

## Status

U11 is a Vercel Preview candidate for a portfolio service that uses Toss Payments sandbox only. The current descendant build uses Vite, deploys through the GitHub-connected Vercel project, and calls the always-on OCI backend. No real-money payment is in scope.

The merge gate is therefore proportional: keep production untouched while the branch is checked on the local Toss sandbox profile and its Preview, preserve U10 as a Git/Vercel deployment target, and require all repository gates to be green.

Since 2026-12-12 the OCI API allows credentialed CORS only from the production frontend origin and local development origins. A commit-specific Preview origin (`*.vercel.app`) is rejected, so a Preview can show screens and static assets but cannot log in, call the API, or start a payment. Payment checks therefore run on the local Toss sandbox profile before merge and on the production origin after deployment. A separate artifact store, production payment operator, and real-money rollback drill are not required for this project.

## Release identities

| Release | Git identity                                              | Role                                                                                           |
| ------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Pre-U10 | `02a5228f11236e8ba3394fa4ba8fa550c856bc5b`                | Legacy migration input producer only; never use after U10 records exist.                       |
| U10     | `408d3030e3250365ae5dfac0ff258ddddefbb7c0`                | Minimum rollback/comparison target with the versioned checkout/callback schema and v1 gateway. |
| U11     | Reviewed branch commit and its commit-specific Vercel URL | Same U10 browser/server contracts with the official npm v2 gateway only.                       |

Vercel creates Preview deployments for non-production Git branches and commit-specific URLs remain tied to one commit. Record the U11 commit URL from the deployment. If U10 needs a fresh comparison URL, create a targeted deployment from its SHA in the Vercel dashboard or push a temporary comparison branch pointing at that commit.

- [Vercel Git deployments](https://vercel.com/docs/git)
- [Vercel generated deployment URLs](https://vercel.com/docs/deployments/generated-urls)

## Preview configuration

The project owner confirmed that Vercel environment variables are configured. The Preview build must still prove the following categories without printing their values:

- `REACT_APP_API_URL`: the HTTPS OCI backend origin;
- `REACT_APP_TOSS_CLIENT_KEY`: an API-individual sandbox key beginning with `test_ck_`;
- the existing Google Maps and CloudFront browser-public values when those flows are exercised.

The Preview build still needs these values to build and to render, but its API calls are rejected by CORS (see Status). Do not copy keys, cookies, reservation IDs, payment keys, names, or email addresses into deployment notes or test artifacts.

## Vite deployment and rollback contract

The repository-owned `vercel.json` runs `npm run build`, publishes `build/`, and
uses Vercel's Vite SPA rewrite for direct route loads. Higher-level rewrites
check the deployment filesystem first, so `/static/*`, icons, and other public
files are served as files rather than rewritten to HTML. Content-hashed
`/static/*` assets are immutable for one year; `index.html` must revalidate.

Before promoting a candidate:

1. Record the candidate commit and commit-specific Preview URL.
2. Retain the last known-good deployment and confirm its generated URL still
   loads its own HTML and hashed lazy chunks. Do not delete it or rebuild its
   commit with a different environment.
3. Open one tab on the previous production alias, deploy/promote the candidate,
   then trigger a route that was not loaded before promotion. Record whether
   the old tab can still fetch its previous lazy chunk.
4. Direct-load and refresh every public/protected route category on the
   candidate so the SPA fallback and static-file precedence are exercised.
5. On failure, restore the previous immutable deployment/alias in Vercel and
   repeat its HTML, static-asset, and direct-refresh checks.

Vercel retaining an old deployment URL is the rollback primitive; it does not
by itself prove that a plain Vite SPA tab opened on a moving production alias is
version-pinned. The old-tab check above is therefore required evidence, not a
claim made from repository configuration. This project currently uses the
Hobby-scale portfolio workflow, so no unsupported Skew Protection guarantee is
assumed.

The repository configuration and local production build can be verified without
the backend. The Preview deep-link/previous-tab check, and the OCI credentialed
session and Toss sandbox flow on the production origin, are still deferred while
backend work continues and must not be marked complete from local evidence.

- [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite)
- [Vercel project configuration](https://vercel.com/docs/project-configuration/vercel-json)
- [Cache-Control headers](https://vercel.com/docs/caching/cache-control-headers)
- [Vercel Skew Protection and supported frameworks](https://vercel.com/docs/skew-protection)

## Sandbox payment check

Run these steps before merge on the U12 local Toss sandbox profile (`npm run test:local:toss`, see [the smoke runbook](../qa/frontend-architecture-smoke.ko.md)), and again on the production origin after deployment. The U11 commit Preview cannot run them because the API rejects its origin. Keep screenshot, trace, video, and HAR disabled by default. Record only safe status codes, counts, durations, and pass/fail results.

1. Load the official `/v2/standard` SDK and observe zero v1 requests.
2. Create one reservation (on the local backend for the local profile, on OCI for the production origin) and open one `CARD`/`KRW` sandbox payment request.
3. Verify a double click still produces one request.
4. Cancel the payment and retry from the preserved checkout.
5. Complete one sandbox success redirect and verify callback credentials are scrubbed before authenticated rendering.
6. Verify exact order/amount ownership and one confirm POST; ambiguous outcomes reconcile through status only.
7. Exercise the fail callback and verify it sends no confirm POST.
8. Leave the checkout route and verify the v2 launcher is destroyed once.

Invalid-key, network-failure, timeout, malformed runtime, and duplicate-request branches remain deterministic automated checks; changing the shared Vercel sandbox key solely to reproduce them is unnecessary.

## U10 compatibility check

Open U10 and U11 by their commit-specific Vercel URLs rather than mounting both runtimes in one build. Steps 2 and 3 call the API, which has rejected Preview origins since 2026-12-12, so they can no longer run on the commit URLs; steps 1 and 4 still can.

1. Confirm U10 can build against the same OCI API category and sandbox key category.
2. Confirm U11 still writes the U10 checkout/callback schema.
3. For a retryable callback, verify the recovery path performs status reconciliation without a second payment request or confirm POST.
4. Confirm each immutable deployment URL can still load its own hashed lazy
   chunks from `/static/*`; separately perform the production-alias old-tab
   check described above.

Because U11 remains a Preview until these checks pass, a failed candidate is handled by not merging it. A production rollback drill is optional for the sandbox portfolio service. After a later production deployment, Vercel Instant Rollback can restore the immediately previous production deployment on Hobby; Preview deployments themselves are not Instant Rollback targets.

- [Vercel Instant Rollback](https://vercel.com/docs/instant-rollback)

## Completion record

U11 is complete when all entries are satisfied:

- [ ] reviewed U11 commit and commit-specific Preview URL recorded
- [ ] Vercel Preview build succeeded with the configured OCI/sandbox categories
- [ ] Vite SPA direct refresh, previous-deployment retention, and production-alias old-tab lazy-chunk check passed
- [ ] sandbox cancel, retry, success, fail, confirm, and status checks passed on the local Toss sandbox profile before merge and on the production origin after deployment
- [ ] U10 commit remains available as a comparison/redeploy target
- [x] retired `src/platform/integrations/tossPaymentsV1.ts` removed
- [x] source and production build enforce v2-only runtime ownership
- [x] Knip, architecture, test, browser, lint, and build gates green in the reviewed worktree
