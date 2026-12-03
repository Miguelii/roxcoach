# Activity Page Speed Implementation Plan

**Goal:** Open the activity detail page (`/activities/[id]`) about 10 times faster from the calendar and the
dashboard, with every gain measured before and after.

**Architecture:** The page's data goes into the browser's router cache (`'use cache: private'`, 5
minutes), so links can prefetch the whole page and the click needs no request. A shared
`ActivityLink` decides when each link prefetches. The strength comparison reads the earlier workouts
and their sets in one query instead of two in a row. Client actions that change what an activity
page shows drop the router cache, and only those, since it cannot be dropped page by page.

**Tech Stack:** Next.js 16.4 (Cache Components, Partial Prefetching), React 19.3, Effect v4,
Supabase (`roxcoach` schema), vite-plus tests.

**Specs amended:** `tech-specs/core/ux-design.md` (Calendar, Activity detail),
`tech-specs/core/architecture.md` (tRPC, Server Components), `tech-specs/core/dashboard-progress.md`
(strength reads, recent runs).

## How it was measured

Local production build (`pnpm build`, `pnpm start`) on a laptop against the real Supabase project
(France). From this machine an Auth round-trip is 59 to 159 ms (p50 136) and a REST round-trip 59 to
86 ms (p50 64). The browser harness clicked a link on the calendar and timed the moment the activity
name showed; the document harness streamed the HTML with `fetch` and timed the moment the activity
name arrived. Medians of 5 to 7 runs. The database script was read-only, used the service role and
printed only timings and counts.

## Results

| What                                                     | Before                               | After                                                     |
| -------------------------------------------------------- | ------------------------------------ | --------------------------------------------------------- |
| Click on a prefetched link (week agenda, day panel), run | 386 to 434 ms, median 413 (875 cold) | 21 to 43 ms, median about 40 (109 on the first page open) |
| Same, ride                                               | 387 to 404 ms, median 394            | 16 to 43 ms, median 29                                    |
| Same, strength                                           | 391 to 961 ms, median 722            | 13 to 43 ms, median 21                                    |
| Month grid, click after 300 or 600 ms of hover           | about 400 ms                         | 21 to 40 ms                                               |
| Month grid, click after 0 or 150 ms of hover             | about 400 ms                         | about 400 ms (unchanged)                                  |
| Full page load, time to content (run, ride, strength)    | 237, 304, 360 ms                     | 221, 265, 305 ms                                          |
| Full page load, HTML (run, ride, strength)               | 208, 320, 178 KB                     | 240, 368, 239 KB (gzip about +11, +18, +7 KB)             |
| Strength history (comparison)                            | 2 reads in a row, p50 131 to 149 ms  | 1 embedded read, p50 66 to 73 ms                          |

- A prefetched click makes no request and shows no skeleton: 10 to 34 times faster at the median.
- Before, a click waited for the server (TTFB 81 to 128 ms, last byte 267 to 447 ms) and then for
  React's Suspense reveal throttle, which keeps a just-shown skeleton for at least 300 ms. Only a
  finished prefetch avoids both.
- In the month grid a prefetch still running at the click is not reused: the navigation sends its
  own request and the click costs what it did before. Hover-to-click on a desktop is usually a few
  hundred milliseconds; a prefetch takes 260 to 290 ms of server time here.
- The embedded strength read gave exactly the same history and sets as the two reads on 6 workouts
  of 2 athletes (2 to 35 earlier workouts, 0 to 132 sets).
- The full page load gained 16 to 55 ms (the strength read, and noise). Its HTML grew because
  Next embeds a copy of the cacheable page segment (a `Uint8Array` row in the flight data) so the
  router cache can reuse it. A 4 minute `stale` gives the same HTML, so the 5 minute default stays.

### Prefetch cost

| View                                   | Links | Full prefetches | Decoded | Over the wire |
| -------------------------------------- | ----- | --------------- | ------- | ------------- |
| Week agenda (this week)                | 4     | 5               | 171 KB  | 55 KB         |
| Month grid, November, on viewport      | 25    | 26              | 990 KB  | 308 KB        |
| Month grid, November, on intent (kept) | 25    | 0 (1 App Shell) | 14 KB   | 5.8 KB        |

Every full prefetch is a server render (2 Auth round-trips and 4 to 5 queries), kept for 5 minutes
in the browser. That is why the month grid prefetches on intent and the views with at most about 14
links (week agenda, day panel, the 5 recent runs) on viewport. The dashboard list was not measured
live: the account used is in Strength mode, which has no recent list.

### Cost of a refresh

`router.refresh()` is the only way client code can drop the router cache, and in Next 16.4 it always
drops all of it: invalidating bumps one global version (`segment-cache/cache.js`), so every cached
route goes stale and the visible links prefetch again. `revalidatePath` and `revalidateTag` in a
Server Action do the same, and from a route handler (tRPC) they do not reach the browser. One
refresh, measured on the production build (every request after `router.refresh()`):

| Page where it runs                          | Requests | Over the wire | Decoded | The page itself |
| ------------------------------------------- | -------- | ------------- | ------- | --------------- |
| `/goals` (saving goals)                     | 6        | 26 KB         | 76 KB   | 201 ms, 11 KB   |
| `/settings` (saving the profile)            | 6        | 26 KB         | 77 KB   | 240 ms, 11 KB   |
| `/integrations` (sync, clear)               | 5        | 24 KB         | 71 KB   | 499 ms, 11 KB   |
| `/dashboard` (sync button, Strength mode)   | 5        | 29 KB         | 98 KB   | 476 ms, 15 KB   |
| `/calendar` (sync button), 4 activity links | 11       | 79 KB         | 246 KB  | 389 ms, 11 KB   |

React Query data and client state stay. The rest is the App Shells of the navigation links (2 to 4
KB each) and, on the calendar, the 4 visible activity links prefetching again (4 server renders).
Before, each of the 6 triggers always refreshed. Now a goals save without reclassified runs, a
profile save that keeps both heart rates and a sync that imported and updated nothing cost no
request. That part is checked by the tests (the refresh is not called), not measured live: those
actions write to the account.

## What keeps a full page load from 10x

- Each request pays an Auth round-trip in the proxy (`getClaims` falls back to `getUser` because
  the project signs JWTs with HS256: its JWKS has no keys) and another in the page (`getSession`
  calls `getUser`), before the one parallel database round-trip (plus one for strength). That is
  3 to 4 round-trips in a row, 60 to 140 ms each from here.
- Asymmetric JWT signing keys would let `getClaims` verify the token locally and remove the Auth
  round-trips of the proxy and the layout. It is a setting of the Supabase project shared with
  another app, so it is a decision for its owner, not part of this change.
- Deployed next to Supabase, a round-trip costs about 5 to 30 ms instead of 60 to 140, which shrinks
  the full load and the prefetch time (and so the hover needed in the month grid) by the same ratio.

## Tasks

### Task 1: Cache the page data in the browser and prefetch links

- [x] `src/app/(app)/activities/[id]/page.tsx`: `loadActivity` is `'use cache: private'` with
      `cacheLife({ stale: 300 })` (it was `React.cache` with `connection()`).
- [x] `src/components/activity-link.tsx`: `ActivityLink` with `prefetchOn: 'viewport' | 'intent'`
      (`prefetch={true}`, or `'auto'` until `mouseenter`, `focus` or `touchstart`), and a
      `data-prefetch` attribute (`full` or `auto`).
- [x] Calendar month grid on intent; week agenda, day panel and dashboard recent runs on viewport.
- [x] Tests: `activity-link.test.tsx`, month view, week view, day panel, run progress view.

### Task 2: Strength history in one query

- [x] `selectStrengthHistoryBefore` (activities repository) embeds `strength_sets(...)` under the
      last 150 earlier strength workouts, filters the sets by `user_id` and, when every current set
      has an exercise id, by those ids plus the sets without one (`or` on the referenced table). A
      workout without a kept set still counts toward the 150.
- [x] `getActivity` uses it; `selectStrengthWorkoutsBefore` and the chunked `selectSetsForActivities`
      (no other caller) are removed.
- [x] Tests: repository (filters, mapping, errors) and service (one more query, its filters).

### Task 3: Keep cached pages fresh

- [x] `src/hooks/use-refresh-activity-pages.ts` (`router.refresh()`), called after saving goals or
      the profile, after a finished Zepp or Lyfta sync and after clearing an integration's
      activities.
- [x] Tests: the sync and clear tests assert the refresh (and none when clearing fails).
- [x] Only when the change reaches an activity page: goals with `reclassified > 0`, the profile
      when `changesHeartRates` (maximum or resting heart rate), a sync when
      `zeppSyncChangedActivities` or `lyftaSyncChangedActivities` (something imported, created or
      updated, or a failed run, which may have stored part of its work). Clearing always refreshes.
- [x] Tests: the three helpers; the sync hooks refresh after a failed run and not after one that
      changed nothing (both new cases fail with the old unconditional refresh).

### Task 4: Specs and checks

- [x] Core specs amended (see above), this plan, the initiatives table.
- [x] `pnpm fmt`, `pnpm check`, `pnpm knip`, `pnpm test`.
