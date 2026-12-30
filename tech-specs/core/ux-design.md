# UX design

Roxcoach has one theme, light only and mobile first, that reads like a writing tool (Superhuman
Docs was the reference, adopted on 2026-12-05): a white page, the Geist neo-grotesk face, bold tight
titles, flat cards drawn by a hairline, a lavender accent, pill buttons and a liquid glass navbar on
the phone. The sidebar and the pages share it. The hues, tones, buttons and motion come from the
[2026-11-21 design system](../initiatives/2026-11-21-design-system/tech-spec.md) (Soft Studio); its
neutrals, face, radii and shadows were replaced by the values below. This file is the working
summary and wins where they differ.

## Tokens in use

All tokens live in `apps/web/src/styles/theme.css` (values) and `apps/web/src/styles/tone.css` (contextual tones).
Never hardcode colors: use semantic tokens (`bg-primary`, `text-muted-foreground`, `bg-sunken`) and
`cn()` for class merging.

- **Neutrals:** page ground `--paper` and cards `--card` are both `#FFFFFF` (cards are told apart by
  a hairline); pills, inputs and tracks `--sunken` `#F4F4F6`; the app chrome (desktop sidebar, auth
  video panel) `--sidebar` `#FCFAF7`, with the selected sidebar item on `--sidebar-selected` `#F2F0EA`; text and primary button `--ink` `#19191C`. Muted text (62%),
  captions (`--ink-45`, large or non-essential text only) and hairlines are alpha over ink, never
  standalone greys.
- **Hues**, each with a base, a `-soft` tint (surfaces, chips) and a `-deep` shade (text on the
  tint): `signal`, `blue`, `plum`, `slate`, `amber`, `green`, `red`. Light text on a saturated
  surface uses `--on-brand`.
- **Lavender accent:** `plum` is `#7C5CFF`, `plum-soft` `#EDE8FE`, `plum-deep` `#4A2BB8`. The soft
  tint with deep text is the callout and highlight surface; the focus ring is lavender
  (`rgba(124, 92, 255, 0.5)`).
- **Orange rule:** `signal` (`#FF5B2E`) means only the primary call to action, the logo dot
  and the heart rate and goal lines in charts. White text never sits on it (3.1:1); a fill that
  carries white text uses `signal-strong` (`#CC3D15`, 5.0:1). Bad news is `red`, caution is `amber`.
- **Tones:** `data-tone="<hue>"` remaps `--tone`, `--tone-soft`, `--tone-deep` and `--tone-ink`.
  `--tone` is always a fill that carries `--tone-ink` at AA, so the `plum` and `green` tones fill
  with their deep shade.
- **Elevation:** `shadow-soft` is a 1px hairline ring with an almost invisible drop, so cards read
  flat; `shadow-lift` adds a wide soft shadow for popovers and sheets. Never dark.
- **Cards are single layer:** white `bg-card` with `shadow-soft` and the 16px radius, no outer frame.
- **Radii:** `--radius` 12px; 12px inner cards (`--radius-surface-inner`), 16px outer cards and
  sheets (`--radius-surface`), full for buttons, pills and the phone nav.
- **Motion:** `ease-spring` = `cubic-bezier(0.32, 0.72, 0, 1)`; 200ms presses, 500ms state changes,
  700ms entries. Respect `prefers-reduced-motion`.

## Typography

Geist (`--font-geist`, variable) for display, body and numbers; Geist Mono only for code. Sentence
case everywhere. The bare `.display` class sets face, weight 600 and tracking and leaves the size to
the call site. The scale is component classes in `globals.css`, not `--text-*` keys (tailwind-merge
would drop a text-size key when a text colour is applied):

| Class                | Mobile / md+ | Weight | Use                           |
| -------------------- | ------------ | ------ | ----------------------------- |
| `.type-display`      | 40 / 56px    | 700    | page hero line                |
| `.type-title`        | 36px         | 600    | page title (`PageTitle`)      |
| `.type-heading`      | 20 / 22px    | 600    | section and card titles       |
| `.type-subheading`   | 16px         | 500    | list item titles              |
| body (default)       | 15.5px       | 400    | reading text                  |
| `text-md`, `text-xs` | 13px, 12px   | 400    | secondary lines, captions     |
| `.eyebrow`           | 10px caps    | 500    | kicker pill above titles      |
| `.type-metric`       | 28px         | 600    | stat values (tabular figures) |
| `.type-metric-xl`    | 56px         | 600    | hero numbers                  |

## Sidebar

The desktop sidebar sits on `--sidebar` with a hairline on its right edge. The ROXCOACH wordmark
(sidebar and phone top bar) is `.display` at weight 800 (`font-extrabold`). The active item is a
light ink tint (`bg-ink/6`, ink text) that slides between items; other items are muted and take a
fainter tint (`bg-ink/4`) on hover. Settings in the footer uses the same states. The phone top bar
is white like the page.

## Buttons

`Button` (`apps/web/src/components/ui/button.tsx`): every size is a full pill, 48px tall on mobile and 40px
from `md:` up for the default size. `default` is ink, `signal` is `signal-strong` with white text
(one primary action per screen), `white` and `outline` are card colour with a soft shadow and a
hairline ring, `secondary` is sunken, `destructive` is `red-soft` with `red-deep` text. Pressing
scales to 97%. A trailing arrow icon sits in its own circle flush with the right padding; it is a
composition pattern, not a variant.

## Activity color mapping

| Meaning        | Token                          |
| -------------- | ------------------------------ |
| Run            | blue                           |
| Strength       | plum                           |
| Cross-training | slate                          |
| Race           | amber, always with a flag icon |
| Rest           | sunken, no fill                |
| Done, positive | green                          |
| Danger, errors | red                            |

Color is never the only carrier of meaning. Every chip has an icon (Tabler icons) and a text
label; chart zones also differ by dash and marker.

## Product register and principles

Register: product (a tool, not a marketing site; the landing page is the one exception, see [Landing page](#landing-page)). Personality: sharp, minimal, trustworthy, a
coach that respects your time.

1. **Quiet authority.** Hierarchy, spacing and typography carry the design. No decoration.
2. **One thing at a time.** Each screen has one job.
3. **Show the work.** Coach answers quote the numbers they are based on.
4. **Respect the decision.** The athlete stays in control of every choice.
5. **Honest empty and error states.** Always say what happened and what to do next.

Anti-references: chatbot bubbles, "AI" sparkle iconography, social feeds, dashboards with many
competing widgets, generic fitness-app gradients.

Accessibility: WCAG AA contrast, visible focus, full keyboard use, `prefers-reduced-motion`
respected, screen-reader labels on every icon-only control and on every calendar cell.

## Layout

- App shell: a left sidebar with the logo and primary nav (Dashboard, Calendar, Events, Goals, Integrations) and a Logs item after them for admins only (desktop only: the phone has no link to Logs), with Settings in the sidebar footer above Log out,
- App shell loading: the authenticated layout never awaits the request. It starts `loadShellSession` (after `connection()`: the claims for the admin flag, and the `coach_enabled` and `dashboard_mode` cookies) and passes the promise down, so `AppShell` and each page's own static parts and loading states are in the prerendered static shell: a cold load paints the sidebar with its active item and the page frame at once, never an empty main area. Only the parts that show the session wait for it, each behind its own `Suspense`: the Logs link (nothing meanwhile), the coach toggle (a switch-sized skeleton; `useCoachEnabled` reads the promise unless the athlete changed it), the coach chat island, and the sidebar mode switch and phone mode drawer (the plain `DashboardModeToggle` meanwhile). A page that reads the URL above its own boundaries (`usePathname` suspends on a dynamic param such as `/activities/[id]`, and `useSearchParams` in a prerender) falls back to `AppShellSkeleton` (logo and primary links, no active item, admin link or coach toggle), the outer boundary of the layout.
  plus a Log out button at its bottom (a direct button, not a dropdown). On a phone the top bar
  shows the logo and, on its right, an outlined dashboard icon button ("Change dashboard") that opens
  `DashboardModeDrawer` (`apps/web/src/modules/dashboard/components/dashboard-mode-drawer.tsx`, a bottom `DrawerFormLayout`
  without a footer) with the dashboard mode switch; picking a mode saves it and closes the drawer. On mobile use a compact top bar and a floating bottom
  navigation pill (`MobileNav` in `apps/web/src/components/mobile-nav.tsx`, the `GlassTabBar` of `@glass-sdk/liquid-glass`
  inside the `GlassScene` that `AppShell` renders as its root: light glass that refracts the page, a solid card under
  `prefers-reduced-transparency`; the selection lifts into a lens that can be dragged across the tabs) with five slots (thin 1.5 stroke icons and regular weight labels, like Instagram on iOS): Dashboard, Calendar, the coach button (centered,
  filled, opens the coach panel), Integrations and More. More is an action, not a route: it opens
  `MoreNavDrawer` (`apps/web/src/components/more-nav-drawer.tsx`, a bottom `DrawerFormLayout` without a footer) with
  links to Events, Goals and Settings and a Log out button; choosing a link closes it. More is selected
  while its drawer is open or the route is one of those destinations (`/races/...` included), Coach while its panel
  is open, and a page without a tab (an activity) keeps the last one selected. Releasing the lens on Coach or More
  opens it. See [liquid glass tab bar](../initiatives/2026-12-04-liquid-glass-nav/tech-spec.md) and [2026-12-01-settings-pages-nav-design.md](../initiatives/2026-12-01-settings-pages-nav/tech-spec.md). It sits low, like Instagram's: its bottom edge is
  at the safe area (the home indicator) with at least 8 px to the screen edge. Page content reserves
  `pb-24` above it.
- Page container: every app page (dashboard, calendar, activity, events, goals, integrations, settings, logs) uses
  `main-container-lg`, so they all share one width.
- Light only: there is no dark theme.
- Mobile first: the athlete will mostly check this on a phone.
- Installable app (PWA), following the Next.js PWA guide: `apps/web/src/app/manifest.ts` (name Roxcoach,
  `start_url` `/dashboard`, `standalone`, white (`#FFFFFF`) for background and theme, 192 and 512 icons
  plus a maskable one), the icons in `public/` (`android-chrome-192x192.png`,
  `android-chrome-512x512.png`, `apple-touch-icon.png`; the proxy matcher already lets these names
  through without a session), and in the root layout `viewportFit: 'cover'`, `themeColor` and
  `appleWebApp` so it runs full screen on a phone. The icon is a rising line ending in a dot on the
  ink color. It needs HTTPS to be offered for installation. On a phone, a bottom sheet
  (`InstallPrompt`, mounted in the root layout so it is offered on the login page too, before
  signing in) offers installing the app about 1.5 s
  after opening it: with the browser's `beforeinstallprompt` event (Chrome, Edge) an "Install app"
  button opens the native install dialog; on iOS Safari, which cannot install from code, the sheet
  shows the Share, Add to Home Screen steps and a "Got it" button. "Not now", swiping the sheet away
  or declining the native dialog saves `roxcoach:install-prompt-dismissed` in localStorage (JSON
  with the time of the dismissal and the build it was made on, `{ at, build }`) and the sheet stays
  away for 72 hours on that same build. After 72 hours, or once a new build is deployed, the value is
  stale (and removed) and the sheet is offered again. The build is `NEXT_BUILD_ID` (the commit
  SHA on Vercel), read by the root layout and passed to `InstallPrompt`; when it is unknown (local
  dev) only the 72 hours apply. An old flag, the old bare time, or a corrupt or future value
  counts as stale; it never shows when the app already runs installed
  (`display-mode: standalone`) or on a wide screen. When storage is blocked the choice is simply not
  remembered. Out of scope on purpose: web push
  notifications (they need VAPID keys, a stored subscription and a sender) and offline caching with
  a service worker; neither is required to install the app.
  Launch screen: every page is `no-store` and the proxy checks the session first, so an installed
  app waits on the network before its first paint. Android covers that wait with the splash it
  builds from the manifest (white background and the icon). iOS ignores the manifest splash and
  shows white unless the page declares `apple-touch-startup-image` links, so the root metadata
  (`appleWebApp.startupImage`, `APPLE_STARTUP_IMAGES` in `apps/web/src/lib/apple-splash.ts`; `appleWebApp.capable`
  only writes `mobile-web-app-capable`, so `other` adds `apple-mobile-web-app-capable`, the name
  Safari reads before it shows a startup image) lists one per
  iPhone screen since the SE (portrait, an exact `device-width`, `device-height` and
  `-webkit-device-pixel-ratio` media query each: iOS skips an image that does not match the phone
  exactly). The images are generated at build by `apps/web/src/app/apple-splash/[size]/route.tsx`
  (`ImageResponse`, one per screen through `generateStaticParams`, 404 for any other size): the app
  icon, 28% of the screen width with the rounded corners of the iOS icon mask, centred on the white
  manifest background, so the launch flows into the white first paint. iOS fetches them when the
  app is added to the home screen, so the proxy matcher skips `apple-splash`, and an app installed
  before them only shows them once it is added to the home screen again. iPads are not listed (the
  app is portrait, phone first).
  When the app runs installed (`display-mode: standalone`), it does not zoom, like a native app:
  `html` gets `touch-action: pan-x pan-y` (no pinch or double-tap zoom, Chrome), and
  `StandaloneZoomLock` (root layout) adds `maximum-scale=1, user-scalable=no` to the viewport and
  blocks iOS `gesturestart`, which also stops iOS zooming into a focused input. In a browser tab
  zoom stays available, for accessibility.

## SEO and share cards

The app is open source and its public, indexable pages are the landing page (`/`) and `/login`; every
other page needs a session (the proxy sends crawlers to `/login`) and `/signup` stays `noindex` (access code only).

- **Defaults** live in `SITE_METADATA` (`apps/web/src/lib/seo.ts`), exported as the root layout's
  `metadata`: title template `%s | Roxcoach`, a description under 160 characters, keywords,
  `robots: index, follow`, and `metadataBase` from `NEXT_PUBLIC_WEBSITE_URL`, so relative URLs
  resolve to the deployed origin.
- **Share card:** Open Graph (`og:type` website, site name, `en_US`) and X (`summary_large_image`)
  both use `public/assets/brag.jpg` (1920x1080), the poster of the README video
  `public/assets/brag.mp4`. Replacing the poster means replacing that file, same name and size.
- **`/`** sets its own absolute title and `alternates.canonical: '/'`.
- **`/login`** sets `alternates.canonical: '/login'`, since protected pages redirect there with a
  `?returnTo=` that would otherwise create duplicate URLs.
- **`robots.txt`** (`apps/web/src/app/robots.ts`) allows everything except `/api/` and links the sitemap.
  **`sitemap.xml`** (`apps/web/src/app/sitemap.ts`) lists `/` and `/login`. Both are outside the proxy matcher.
- Tests: `apps/web/src/app/__tests__/seo.test.ts`.

## Screens

| Route                 | Access    | Job                                                                                   |
| --------------------- | --------- | ------------------------------------------------------------------------------------- |
| `/`                   | public    | landing page: what the app does, sign up or sign in                                   |
| `/login`              | public    | sign in                                                                               |
| `/signup`             | public    | create an account with an access code (404 while closed)                              |
| `/dashboard`          | protected | training progress overview                                                            |
| `/calendar`           | protected | activity and race calendar, activity upload                                           |
| `/activities/[id]`    | protected | one workout: numbers and laps                                                         |
| `/activities/compare` | protected | two runs compared: differences, charts, splits                                        |
| `/races`              | protected | list, create, edit races and goals                                                    |
| `/goals`              | protected | weekly goals and run types                                                            |
| `/integrations`       | protected | one tab per integration (Lyfta, Zepp, COROS when available; `?tab=zepp` opens Zepp)   |
| `/settings`           | protected | profile, dashboard (`?tab=goals` and `?tab=integrations` redirect to the pages above) |

`/` redirects to `/dashboard` when signed in with access and shows the landing page otherwise.

### Landing page

`apps/web/src/modules/landing`, on `/` ([tech spec](../initiatives/2026-12-30-landing-page/tech-spec.md)). It is the only
page with its own look, and nothing of it is used inside the app:

- **Palette:** `.landing-theme` (`apps/web/src/styles/landing.css`) remaps the semantic tokens to a cream ground
  (`#F7F5F3`), warm brown ink (`#37322F`) and hairlines at 12% of it. Components still use only semantic tokens.
- **Faces:** Instrument Serif for the hero title, Inter for the rest, loaded
  by `apps/web/src/app/(landing)/layout.tsx`.
- **Layout:** one 1060 px column between two hairlines, hatched gutters beside the card rows. On a phone the
  sections stack and nothing is cropped.
- **Navigation:** the pill is sticky and follows the scroll on a translucent, blurred ground; the line that crosses
  it stays at the top of the page.
- **Rotating cards:** the active card fills a progress line for 6 s and passes to the next one. It pauses on hover
  and keyboard focus, stops when a card is picked, and never starts under `prefers-reduced-motion`.
- **Honest content:** app screens are drawn in code and labelled "Example data". No invented customers, quotes,
  prices or usage numbers. Integrations and file formats are never named, since they change often.

### Auth layout (login and sign-up)

`apps/web/src/app/(auth)/layout.tsx` splits both pages side by side from `lg` (1024 px): on the left (3/5 of
the width) the brand video `public/assets/brag.mp4` on the `--sidebar` ground, sticky at full viewport
height and shown whole (`object-contain`; its own background, `#F5F5F3`, is close enough to blend); on the
right a white panel with a hairline border and the form centered. Below `lg` the video panel is
hidden and the form is the bordered card centered on the white page; from `lg` the card drops its border and
padding, since the white panel already frames it.

The video (`AuthVideo`, `apps/web/src/modules/auth/components/auth-video.tsx`) is muted, looping, inline, decorative
(`aria-hidden`) and has `preload="none"` with `brag.jpg` as the poster. It only plays while its panel
is visible (the `lg` media query) and the user has not asked to reduce motion, so a phone never
downloads it; a refused play leaves the poster. A ghost icon button in the bottom left corner
pauses and plays it ("Pause video" / "Play video"), also when reduced motion kept it paused.

### Login

The form card: logo, email, password, one primary button. Inline field
errors, a single generic failure message, a loading state on submit. No link to reset a password;
a link to `/signup` shows only while sign-up is open. Uses the shadcn form pattern (`Form`, `FormField`, `FormControl`, `FormMessage`).

Every secret field (login and sign-up password, Zepp password, Lyfta API key) is a `PasswordInput`
(`apps/web/src/components/ui/password-input.tsx`): an eye button at the right end of the field shows and
hides what was typed. It is a `type="button"` with `aria-pressed` and a "Show password" / "Hide
password" label (`secretName` changes the noun, "Show API key" for Lyfta), disabled with the input.
Its test id is the input's plus `-toggle`.

### Sign-up

The login card with three fields: name, email and password (8 to 72 characters; the access code field
is disabled for now, see [signup-access-code.md](signup-access-code.md)), one primary
button ("Create account") and a link back to sign in. One generic failure message for every
refusal. The page is a 404 while sign-up is closed. See [signup-access-code.md](signup-access-code.md).

### Dashboard

The dashboard is focused on training progress, not the calendar. Its title greets the athlete by
first name for the hour in their profile timezone ("Good morning, Miguel": morning from 5:00,
afternoon from 12:00, evening from 18:00, `greetingFor` and `hourIn` in `modules/dashboard/utils/dashboard.utils.ts`),
a skeleton while the profile loads and "Hello" when it fails. It shows the real-data weekly
summary (time and sessions of this week, plus run and bike km in triathlon mode, with zeros when there is nothing yet), followed by
this week's goals (full width in strength mode, beside the running summary in triathlon mode). The summary metrics fill their row without empty
grid cells. The mode-specific
progress uses a two-column block grid on desktop and a single column on a phone. Triathlon has three
tabs (Overview, Run, Bike); Strength gives its summary and exercise section full width, then pairs its
volume and workout charts. Loading placeholders follow the same layout.
The **Triathlon** or **Strength** choice is a segmented control at the bottom of the
desktop sidebar and in its own Settings tab, Dashboard (so a phone user, who has no sidebar, can change it); it is
saved in `athlete_profiles.dashboard_mode` (applied at once, reverted with a toast if the save
fails) and is not on the dashboard page. The Run and Bike tabs have one range control (3M, 6M, 1Y) beside the tabs, and in Strength mode every chart has its own. They all share the one range kept in the URL
(`range`, default `12m`), so picking it moves every chart; the page header has none.
In triathlon mode the week summary and goals sit in the Overview tab with the next event, a running summary of the
last four complete weeks (volume, consistency and pace at the same effort) beside
the goals on a wide screen, and the latest runs and rides at full width. The Run tab shows personal bests, a headline on the last four complete weeks against the four before (with a bar per week to pick one), the training
intensity (share of easy, moderate and hard time), pace by heart rate zone, pace trend and recent runs, two cards per row from `xl` (1280 px). The Bike tab shows the same cards for the rides: personal bests (20K, 40K, 60K, 90K), the four-week headline, then average speed, average heart rate and recent rides, three in a row from `xl`.
Strength shows a progress summary, the top four
exercises by default (or one exercise chosen from a dropdown on desktop and a bottom drawer on a
phone), and training volume and workouts per week. Each exercise block shows its picture, latest
top set and a chart over time. In strength mode the week strip has no distance tiles and its
time and sessions count strength workouts only. Every chart has a text summary for screen readers; there are no data tables, only charts. Full behavior, data and design
rules are in [dashboard-progress.md](dashboard-progress.md). "Today" comes from the athlete
timezone in `athlete.getProfile` (`todayIn(timezone)`), never from the browser clock. Upcoming races remain on `/races`. A shared action group offers activity upload
and manual Lyfta sync.

The dashboard loads its profile (timezone and mode), the 35-day summary and the progress series through tRPC client queries. While they load, the
real header and cards are drawn with placeholders where the values go, never a page of skeleton
blocks (see [dashboard-progress.md](dashboard-progress.md)). React Query
retains the summary while navigating between routes and revalidates it after 30 seconds. Uploads
invalidate the calendar and both progress queries, which refreshes the calendar, summary and charts. The client query
cache is cleared on logout.

### Calendar

The `/calendar` page owns the activity calendar. Dashboard and Calendar share an action group with
"Upload activity" and "Sync". Upload opens the existing drawer with its idle, uploading,
error and success states. "Sync" is one button for every integration (Lyfta and Zepp today,
see [lyfta.md](lyfta.md) and [zepp.md](zepp.md)). It never syncs by itself: it opens a list with one
row per connected integration (name, last sync, a sync icon) and the athlete picks one. An
integration the athlete has not connected is not listed (COROS is also left out while its status loads or
fails, because it may be switched off); with none connected the list says so and
links to Settings. The list is a popover under the button on a wide screen and a drawer from the bottom on
a phone (the shared `PopoverDrawer`). Each integration reports through toasts and exposes a
`use-sync-<name>` hook that returns a `SyncSource` (`apps/web/src/types/sync-source.ts`); a new integration is
one more hook in the list. A sync runs in the background (see
[2026-11-23-background-sync-design.md](../initiatives/2026-11-23-background-sync/tech-spec.md)): pressing a row shows
the info toast "Syncing your activities. They will be available shortly."; while the stored sync
state is `running` the row and the button show a spinner and the row is disabled (also after a
reload, since it comes from the polled status); when the run this tab saw `running` ends, the row
shows the final success or error toast once. A page that loads after the run ended shows no toast,
and the Settings cards show the last result inline and toast the last error instead. See [manual-upload.md](manual-upload.md) for upload details.

The calendar is fed by `training.getCalendar({ from, to })`, a single query, returning activities
and upcoming or completed races for the visible range, never cancelled races. Items are typed as a
discriminated union on `type` (`activity`, `race`; the race member carries a `RaceSummaryDTO`),
merged and ordered by date. Every switch on `type` is exhaustive (`Match.exhaustive`).

- Desktop defaults to a month grid; mobile always shows a week agenda.
- Navigation supports previous, next, Today, and a month/week toggle. The URL stores the cursor
  date (`date`) and selected view (`view`) with nuqs, so refresh restores the same calendar view.
- Each day shows up to three activity or race chips. A "+N" overflow opens the day panel. Races
  link to `/races` and do not count as training activity or load.
- Activity chips show compact duration and distance when present. Run chips omit the activity name.
- The month grid's week totals column shows the time, the session count and the distance (runs
  plus rides). The dashboard and the coach keep run km on its own.
- Selecting a day opens a side panel, or a bottom sheet on mobile, with links to its activities.
- Activity chips and day panel items link with `ActivityLink`: the month grid prefetches an
  activity page on intent (pointer, focus or touch), the week agenda and the day panel as soon as
  the link shows (see Activity detail, Loading and caching).
- While a range has no data yet, the real grid is drawn at once (marked `aria-busy`) and the items
  fill in when the query returns. Nothing claims emptiness before that: the month view hides the
  "No activities" line and shows small placeholders in the week totals column instead of "No
  sessions", and the week view shows a placeholder where a day would say "Rest". Moving to another
  range keeps the previous items on screen until the new ones arrive (`keepPreviousData`).
- The calendar page uses the athlete timezone from the profile (`athlete.getProfile`), never the
  browser clock.
- The page reads the profile on the server (after `connection()`), behind one `Suspense` whose
  fallback is `CalendarPageContent` itself, so a return visit draws from the client cache at once.
  The profile reaches the client cache through a `HydrationBoundary`, and the server timezone is
  also passed as `initialTimezone`, which the page renders from until the client query has data
  (the shell creates that query before hydration, so the hydrated value lands after commit). A
  failed server read is left out and the client query fetches it with its own skeleton and error.
  The calendar range is not prefetched: the server cannot tell whether a phone forces the week view.
- After a race mutation, the Races page invalidates `training.getCalendar` and `races.list`
  (`runRaceAction` with an injected `onChanged`), since `router.refresh()` does not reach client
  queries.

### Activity detail

- Header: name, date, category chip. The document title uses the activity name, followed by the
  root title template (`| Roxcoach`).
- A run has a Compare button in the same row as Back, at the right. It opens the comparison with this
  run as the first one (see Compare runs).
- Key numbers: distance, time, average pace, average and max heart rate, calories when stored (Zepp, FIT and TCX give them, GPX does not), effort.
- Laps table with pace per lap.
- Runs (`category = run`) replace the laps table with Strava-style sections
  (`run-route-section.tsx`, see [2026-12-01-run-route-map-design.md](../initiatives/2026-12-01-run-route-map/tech-spec.md)):
    - A route map (MapLibre GL with the OpenFreeMap `positron` style, loaded client side only) with
      start and finish markers, zoom, fullscreen, scale and a replay button that moves a dot along the
      route in 12 s (pauses skipped). On touch, cooperative gestures keep one finger for page scroll.
    - Splits beside the map from `lg` (map 2/3 on the right, splits 1/3 on the left). The heading is
      above the row, so the card and the map share the same top and height (the card's height,
      360 to 560 px, the card scrolls beyond), stacked below `lg` with the map first. Hovering or tapping a split highlights
      that kilometre on the route.
    - Below, one chart of pace (left axis, inverted) and heart rate (right axis) over the distance from
      the stored track (5 s points), with a switch per series, the averages, a tooltip and a cursor
      that moves the map dot (arrow keys on the focused chart too).
    - No positioned points (indoor run) or the map fails to load (one toast "Could not load the map."):
      no map, the splits take the full width. No track (not backfilled yet): the older per kilometre
      Pace and Heart rate area charts at lap resolution.
- Rides (`category = ride`, `ride-route-section.tsx`, see
  [2026-12-01-ride-activity-design.md](../initiatives/2026-12-01-ride-activity/tech-spec.md)): key numbers in km/h
  (average speed, max speed from the track, elevation gain when stored) instead of pace, no splits
  and no laps table. The same route map across the full width (16:9 from `md`, 4:3 on a phone, no
  split highlight), then one chart of speed (left axis in km/h, not inverted) and heart rate over the
  distance with the same cursor and replay. No track: no map and no chart. Time in zones below.
- Runs show the **Run type** control (Long run, Fast run, Chill run, None). Only a type set by hand has a
  line under it: "Set by you" and "Use my rules". "How run types are set" unfolds the rules
  (`RunTypeRulesDetails`), as it does in the weekly goals card when a run type has a goal.
- Runs also show Time in zones below the charts (the same section as free activities), from the
  run's heart rate histogram, so moving time only and Zepp runs included. No histogram (not
  backfilled) or no heart rate: the section is not shown. No max or resting heart rate: the
  Settings empty state.
- Free activities (`category = other`, what the watch saves for a session with no sport of its own)
  are built around heart rate (see
  [2026-11-28-free-activity-heart-rate-design.md](../initiatives/2026-11-28-free-activity-heart-rate/tech-spec.md)).
  Key numbers: time, average and max heart rate, calories and effort when present, and distance only
  from 100 m; never pace. Then a Heart rate section ("Every 5 s") with a heart rate over time area
  chart (`HrTimeChart`): the athlete's zones as labelled bands behind the curve, the line broken at
  gaps over 10 s, and a tooltip with bpm, time and zone. Below it, Time in zones: one row per zone,
  Z5 first, with a bar, the time and the share. Without max and resting heart rate in the profile
  the chart has no bands and Time in zones says "Add your max and resting heart rate in Settings to
  see zones." with a link to Settings. Without a stored series (not backfilled, or a file without
  heart rate) both sections render nothing. A single lap is hidden (it repeats the totals); with two
  or more, the Segment and Pace columns are dropped when no lap has a distance.
- Strength activities show duration, total volume and body weight when available. Lyfta's total
  volume is preferred; otherwise it is calculated only when every set has reps and load. Exercise
  groups follow the stored workout order and show the name with Lyfta's optional image. Sets appear
  in set order as a numbered list with reps, load in kg and RIR when any set has it. Do not show
  rest timers. Legacy sets without exercise order fall back to exercise name; missing images or
  values remain honest. An activity without sets gets an empty state.
- Strength detail, all derived from stored sets (helpers in
  `packages/bff/src/core/helpers/strength-detail.helper.ts`, used by the server and the UI):
    - The workout summary is a set of separate tiles, like the run metrics (white card,
      soft shadow, label and a large value): the headline numbers (duration, total volume, body weight, calories when stored,
      heart rate and effort when present), then what was done (exercises, sets, total reps, heaviest
      set with its exercise, density as volume per minute with a volume and a duration), all in one
      grid. A phone shows two columns: the heaviest set goes last in full width so a long exercise
      name wraps instead of being cut, and a lone tile before it fills its row. From `md` the column
      count follows the tile count so the last row is never a lone tile. Below the grid, one Records
      card lists the records like an activity feed: one row per exercise split by hairlines, a gold
      PR medal, the exercise name as a blue link to its block in the exercise list, then each record
      type in bold with its value, the set behind it and the gain on the same line (wrapping on a
      phone, where the name takes its own line). Lyfta does not
      give calories today, so imported workouts omit them.
    - The Records overview lists each exercise that set a record with a count, one line per
      record type (Weight, 1RM, Set volume, Volume), its value and, when known, the set behind it
      and the gain. A Lyfta activity shows the records Lyfta flagged on its sets (1RM and set
      volume, all-time, no gain because Lyfta does not give the old best); the set that broke one
      also carries a pill, and nothing from our own comparison is mixed in. Any other activity uses
      our comparison with the last `STRENGTH_COMPARISON_HISTORY` workouts: top set (Weight),
      estimated 1RM and the exercise's volume in the workout (Volume), each against the best of the
      earlier workouts, with the gain. With no record it says "No new records this session." (always
      for Lyfta, only with an earlier workout otherwise), and the section is hidden when there is
      nothing to say.
    - Per exercise, next to its name: top set (heaviest load, more reps on a tie), volume with its
      share of the workout, and the estimated 1RM (Epley, one rep is the load itself, only sets of
      1 to 12 reps count). Volume and the top set ignore sets without reps and a positive load.
    - Per exercise, a "Last time" line against the most recent earlier strength workout with the
      same exercise (matched by `exerciseKeyOf`: the Lyfta exercise id, else the lowercase name),
      with the signed change in top set and in volume (each hidden when it did not move) and a
      "Record: ..." pill naming the record types set in the exercise. A first session has no line
      and no record.
    - Per set: a bar scaled to the exercise's top set, a "Top set" pill on the first set that
      matches it, and the set volume at the right.
    - `training.getActivity` returns `strengthComparisons` (`ExerciseComparisonDTO[]`) for strength
      activities with sets: it reads the last `STRENGTH_COMPARISON_HISTORY` (150) earlier strength
      workouts of the user with their sets embedded, in one query (`selectStrengthHistoryBefore`,
      sets filtered by `user_id` and, when every current set has an exercise id, by those ids plus
      the sets without one), as the signed-in user. Other categories get `[]`.
    - `training.getActivity` reads everything in one parallel round-trip (measured on 2026-12-01:
      three rounds in a row cost 110 to 160 ms more per load): the activity row with its
      `hr_series`, `hr_histogram` and `track` columns in one query (`selectActivityDetail`), its
      laps, its sets and the profile for the zones. Every read filters by `user_id`, so nothing
      leaks before ownership is known; on a miss, or when the category does not use a value, it is
      discarded. A failed profile read only fails the request when the activity has heart rate to
      put in zones. `withHeartRate: false` reads the plain row (`selectActivityById`) and no profile.
      Only the strength comparison waits on the activity, because it needs `started_at`: one more
      round-trip (measured on 2026-12-03: 66 to 73 ms, against 131 to 149 ms for the two reads in a
      row it replaced).
- Other activity details when present, plus "Add details" (see
  [manual-logging.md](manual-logging.md)).
- Loading and caching (see
  [2026-12-03-activity-page-speed](../initiatives/2026-12-03-activity-page-speed/implementation-plan.md)):
    - The page reads `training.getActivity` through `loadActivity`, a `'use cache: private'`
      function with `cacheLife({ stale: 300 })`. The result is never stored on the server: it stays
      in the browser's router cache for 5 minutes, which is what lets a link prefetch the whole
      page. `generateMetadata` reads the same function. The content sits behind one `Suspense`
      whose fallback is the page skeleton.
    - Every link to the page is an `ActivityLink` (`apps/web/src/components/activity-link.tsx`) with
      `prefetchOn`: `viewport` prefetches the full page as soon as the link shows (week agenda,
      day panel, dashboard recent runs: at most about 14 links), `intent` keeps only the route's
      shared App Shell until the link is pointed at, focused or touched (month grid, 25 to 40
      links). A prefetched page opens with no request and no skeleton.
    - Whatever changes what an activity page shows drops that cache with
      `useRefreshActivityPages()` (`router.refresh()`), and only then (the run type control
      refreshes the page itself):
        - saving goals when runs were reclassified (the page reads no goals, only the run type);
        - saving the profile when the maximum or resting heart rate changed (`changesHeartRates`:
          the zones are the only part of the profile the page uses);
        - a finished Zepp, Lyfta or COROS sync that imported, created or updated something, or that
          failed (`zeppSyncChangedActivities`, `lyftaSyncChangedActivities`, `corosSyncChangedActivities`: a run stores
          activities as it goes, so a failed one may have stored part of its work);
        - clearing an integration's activities.
    - Next 16.4 cannot drop a single page from the router cache: every invalidation
      (`router.refresh()`, and `revalidatePath` or `revalidateTag` in a Server Action) marks all
      of it stale, and the visible links prefetch again. One refresh costs 5 to 11 requests and 24
      to 79 KB over the wire (measured on 2026-12-03, most on the calendar, whose visible activity
      links prefetch again), which is why the triggers above stay narrow.

### Compare runs

`/activities/compare?first=<id>&second=<id>` compares two of the athlete's runs (see
[2026-12-16-compare-runs](../initiatives/2026-12-16-compare-runs/tech-spec.md), which holds every
rule and its limits). The code is in `apps/web/src/modules/compare-runs/`.

- **Ways in**: the Compare button of a run's activity page, and a round 44 px icon next to each run in
  Recent runs and Recent activities. Both fill the first slot only.
- **URL**: both ids are read and written with nuqs and replace the history entry. The same id twice
  is an empty second slot. An id that is not a UUID, is unknown, deleted, of another athlete or not a
  run gives the not-found page, checked on the server for both slots.
- **Back** is a link to the page in `from`, which every link to the comparison sets: the dashboard with
  its open tab and range, or the run's activity page. No other page is accepted. Without it, Back goes
  to the first run's activity page, or to the calendar.
- **Choosing a run**: an empty slot shows a "Choose a run" button and a filled one "Change". Both open
  the list of runs in a `DetailDrawer`. Closest distance to the other run first, 20 rows at a time.
  Each row has the name, date, distance, pace, time and average heart rate, with one line of headings.
  Below the cards there is nothing until both runs are chosen.
- **Differences**: six tiles, always of the first run against the second and always from the values on
  screen ("12 s/km faster"), with both values under them. A missing value reads "Unavailable" and its
  difference "Cannot compare", never zero. No green or red: a difference is not good or bad by itself.
- **Charts**: pace and heart rate over the distance with one shared cursor (pointer, touch, arrow
  keys). First run solid `blue`, second run dashed `slate`, and the same line markers on the cards,
  tiles, legends and splits. The axis and line helpers are shared with the run page
  (`modules/activity/utils/track-chart-geometry.utils.ts`).
- **Splits**: one row per full kilometre, only when the laps of both runs are kilometres.
- **Data**: `training.getActivity` once per run and `training.listRuns` for the list. The server reads
  the runs of the URL and hands them over with a `HydrationBoundary`; changing a run reads only that
  run. A run that failed to load leaves its card with the Change button and hides the comparison.

### Coach chat

The one place the coach speaks. See [coach-chat.md](coach-chat.md). It is a client island
(`CoachChat`) mounted in the authenticated app layout, available across app pages; there are no
`/coach` or `/plan` routes.

- **Launcher**: from `md` up, a bar fixed at the bottom ("Ask your coach...") that opens the panel.
  On mobile there is no bar: the centered coach button in the bottom nav opens it (the open state
  is shared through `CoachPanelProvider`).
  The desktop bar has an X that hides it (with a toast saying where to bring it back). The desktop
  sidebar has a "Coach" row with a switch that shows or hides the bar. The preference lives in the
  `coach_enabled` cookie (`"0"` = hidden, written by the client, 1 year) rather than localStorage,
  so the server layout reads it (`cookies()` inside a `Suspense`, as the app uses
  `cacheComponents`) and the first paint is already correct, with no flash. It only controls the
  desktop bar: the mobile nav button always opens the coach. The panel is a full-height container on narrow screens and a fixed bottom-right
  panel (26rem wide) from the `md` breakpoint (a CSS-only switch, no portal). Escape or the close
  button returns to the launcher. Focus moves to the input on open.
- **Header**: the coach title, a conversations menu (new conversation, past conversations with
  open, delete with an inline "Delete this conversation?" confirmation) and close. The panel opens
  on the latest conversation once, unless the athlete already started one.
- **Empty state**: greeting and three chips ("How is my training going?", "Am I on track for my
  next race?", "What should I do this week?"); a chip sends its text.
- **Messages**: user text is plain text; assistant text is markdown (`react-markdown`, no raw HTML,
  no images, links filtered and opened with `noopener`). The list follows new text unless the
  athlete scrolled up. A screen-reader live region announces the finished reply once, not each delta.
- **Input**: Enter sends, Shift+Enter adds a line; send is disabled while streaming, where a stop
  button appears. A hint shows near 2000 characters and sending is blocked above it. No microphone.
- **Model caption**: a small muted line (`coach-model-caption`) under the message box, inside the
  panel, naming the model that wrote the latest reply by its friendly name (an unknown id shows
  the raw id). One line with an ellipsis in the narrow panel. A reopened conversation shows the
  model of its last assistant message with a stored model; a new conversation, or a history with
  no stored model, shows nothing. An error keeps the last known caption.
- **Switch note**: when a reply came from a fallback model, a muted, small, centered line
  (`coach-model-switch-note`) "<from> is not available right now. Answering with <to>." sits in the message
  list right before that reply. It is in-session only (not stored, absent in reopened
  conversations), is not an alert and is not announced by the live region.
- **States**: empty, loading history (skeleton), streaming, stopped or cut off (partial text kept
  and labelled "Incomplete reply"), busy ("The coach is busy, try again in a minute"), blocked ("The coach cannot answer that. Try rephrasing."), limit
  ("You reached today's message limit"), sign-in again (401, 403), not set up (503). Every error is
  an error toast, never a block in the panel; the failed text goes back to an empty box so the
  athlete can send it again (sending the same text reuses its user bubble).

### Events

The feature is called "Events" everywhere the athlete reads it (navigation, page title, buttons,
toasts, the calendar chip and day panel, the dashboard banner "Next event"). The route stays `/races`
and the code, test ids, tables and coach prompt keep the `race` names. "Race pace" keeps its name: it is the running term for the goal pace.

`/races` loads the races, profile division and athlete timezone through tRPC client queries in
`RacesView`. Their 30-second stale time lets the shared QueryClient keep data across navigation;
cached results remain visible during background refetches. Initial loading has its own skeleton; a
query error is toasted ("Could not load your events.") and the page renders nothing below its
header. A server render error (`races/error.tsx`) toasts "Could not load your events. Please try
again." and renders nothing. Mutations in `RacesManager` invalidate `races.list` and
`training.getCalendar` without refreshing the page. `RacesList` renders:

- A "New event" button (`race-new`) opening `RaceFormDrawer` (create and edit), right-side on
  desktop and a bottom sheet on mobile. Fields: name, type, date (must be after the athlete's
  today), location, distance in km (running only), goal time `h:mm:ss`, priority and notes. The form sends no distance unless the race is
  running. Blank location and notes are stored as NULL.
- Upcoming races sorted by date as cards (`RaceCardView`): name, date, days to go (from the
  athlete's today), type, location, goal time, priority chip (A: Main event,
  B: Warm-up event, C: Just for training) and, for running races, the required pace (`requiredPaceMps` through
  `formatPace`). Actions: Edit, Complete (`CompleteRaceDialog`: result time with the goal and the
  delta shown while typing), Cancel and Delete. Complete shows a result dialog; Cancel and Delete
  show accessible confirmation dialogs with the race name and consequence. Delete is hidden once a
  race has a result, and its confirmation explains that deletion is irreversible and the coach will no longer see the race.
- A collapsed history (`<details>`) with completed races (result and delta in plain text, for
  example "1:42 slower than goal") and cancelled races (marked Cancelled, Delete only).
- Empty state: "No events yet. Add one so your coach knows your goal."

### Settings

Two tabs (`SettingsTabs`: Profile, Dashboard; default Profile, `?tab=dashboard` opens the other;
`?tab=goals` and `?tab=integrations` redirect to `/goals` and `/integrations`). Profile uses
`trpc.athlete.*` through `ProfileTab`. The `/goals` page renders `GoalsTab` (`trpc.athlete.*`) and the
`/integrations` page renders `IntegrationsTab`, where Lyfta uses `trpc.lyfta.*` for credential
management and manual workout sync. All of them have loading and error states; profile and goals show toasts on save. Lyfta and Zepp connection and sync
states are specified in [lyfta.md](lyfta.md) and [zepp.md](zepp.md).

- **Profile** (`ProfileForm`, hook `use-profile-form`): name, timezone (select of common IANA zones,
  the saved zone is kept when it is not listed), max and resting heart rate and
  notes for the coach. Number fields are entered as text and converted; an empty optional field is
  saved as null. Ranges come from `PROFILE_LIMITS`
  (`packages/bff/src/core/constants/athlete.constants.ts`), shared with the server. Below the form,
  `DeleteProfileSection` has a **Delete profile** button that opens a `ConfirmDialog` ("Keep my
  profile" or "Delete everything"). Confirming deletes the account and all the athlete's data (see
  [athlete-races.md](athlete-races.md), "Delete profile"), clears the query cache and goes to
  `/login`; a failure keeps the dialog open with one fixed message.
- **Goals** (`GoalsForm`, hook `use-goals-form`): see
  [2026-11-27-weekly-goals-design.md](../initiatives/2026-11-27-weekly-goals/tech-spec.md), "Settings: Goals tab" (now its own `/goals` page).
  One card per sport (`GoalsSection`: the dashboard tile surface, `bg-card` with `shadow-soft` and the inner
  surface radius, a `ToneIcon` chip with the sport's `KINDS` icon and tone, a title and a one-line description):
  **Running** (weekly distance, long, fast and chill runs per week, then a **Run types** subgroup with short run
  under km, long run over km, fast pace `m:ss` and a live summary of the rule), **Bike** (weekly distance) and
  **Strength** (sessions per week). An empty field means no goal. From `lg` Running takes the left three fifths
  and Bike and Strength stack on the right; below `lg` the cards stack in that order. Save toasts "Goals saved" or "Goals saved. N runs reclassified.".

### Logs

The `/logs` page (`LogsExplorer` in `apps/web/src/modules/logs`) reads the Roxcoach rows of the shared log
table (see [logs.md](logs.md)). A toolbar has the range pills (`30m`, `1h`, `24h`, `7d`, `30d`, default `30d`) and a
debounced search; both live in the URL. Under it a stacked histogram (30 buckets, one series per
level) in a white card, then pill filters for level (always the four levels, with counts) and for
source, then one card with the list: time, level badge, source, the athlete (display name over the user id, a dash when the log has no user) and message per row (a two line row
on a phone). Tapping a row opens the details in `DetailDrawer`: message, level, source, time, user
and the metadata as formatted JSON with a copy icon that puts the JSON on the clipboard. Level tones: error red, warning amber, info blue, debug slate
(`-soft` fill, `-deep` text). States: a banner when 1000 rows came back (the range is truncated),
"No logs in this time range" when empty and "No logs match these filters" with a clear button when
the filters match nothing.

### Integration cards

The `/integrations` page has one tab per integration (Lyfta first; `?tab=<name>` opens another, an unknown value falls back to Lyfta). Each tab trigger carries a dot with the connection state (green when connected, muted when not, with the state as screen reader text; nothing while the status loads), read from the same `getConnectionStatus` queries as the cards. A panel mounts when its tab is first opened and stays mounted. Each tab holds one card (Lyfta, Zepp). Each starts with the name and a
state pill ("Connected" or "Not connected", the state is in the text), then the last sync and, once
known, how many activities were imported ("142 workouts imported", "38 runs imported"). The primary
action is `Sync`; `Replace API key` (Lyfta) or `Reconnect` (Zepp) is the secondary one. Below a
divider a "Danger zone" holds `Clear activities` and `Disconnect`, each with a one-line explanation
and a destructive button of at least 44 px, apart from Sync so they are not pressed by mistake.
`Clear activities` is disabled with zero activities, while the count is unknown and while a sync or
another action runs. It opens the shared `ConfirmDialog` ("Clear 142 Lyfta workouts?", the 360 day
caveat, `Clear Lyfta activities` / `Keep activities`); a failure keeps the dialog open with an error toast
and a success closes it with a toast. The backend behaviour is in [lyfta.md](lyfta.md) and [zepp.md](zepp.md).

COROS has a tab and a card only when its status says `available`; otherwise `?tab=coros` falls back to
Lyfta. It has no form: `Connect COROS` is a plain link to the server route that starts OAuth (a Next `Link`
would prefetch it and start a flow), and COROS returns to `/integrations?tab=coros&coros=<result>`.
`CorosConnectToast` turns the result (`connected`, `denied`, `expired`, `failed`) into a toast and removes it
from the address. When COROS ended the access the card shows `Reconnect COROS` and keeps the danger zone. A
partial sync says how many activities are left and whether the daily limit of 50 downloads stopped it. See
the [COROS MCP integration](../initiatives/2026-12-15-coros-mcp/tech-spec.md).

## Components

Reuse shadcn components on base-ui only: Button, Card, Dialog, Sheet, Form, Input, Select, Tabs,
Tooltip, Skeleton, Badge, Sonner for toasts. Selects take their label from the
`SelectValue` children. New project-specific components live in `apps/web/src/modules/<feature>/components/`.

Dialogs are centered on desktop and open as bottom sheets on mobile, using the shared `Dialog`
component. Dialogs inherit this behavior without page-specific positioning.
The shared `Drawer` component opens from the right on desktop and from the bottom on mobile.
Feature drawers use this default instead of checking the viewport themselves. An explicit
direction is available only when a drawer intentionally needs different behavior.

Form drawers share `DrawerFormLayout`: a bold title and close control, a scrollable body, and
Cancel plus the primary action in a fixed footer. Footer actions stack vertically at full width on
mobile and sit side by side at equal widths on desktop. Race forms and activity upload use this
layout. The body scrolls only vertically (`overflow-x-hidden`), and the shared `Input` resets the
native date control (`appearance-none`, left-aligned value) so the iOS date field never grows
wider than the drawer. The shared `Drawer` turns off vaul's `repositionInputs` by default: it
shrinks the drawer to the visual viewport when the iOS keyboard opens and leaves a blank band in
the installed PWA, while iOS already scrolls the focused input into view.

| Component       | Purpose                                                       |
| --------------- | ------------------------------------------------------------- |
| `calendar/`     | month grid, week agenda, day panel, chips                     |
| `activity/`     | metrics row, laps table, details dialog                       |
| `compare-runs/` | run cards and list, difference tiles, overlaid charts, splits |
| `coach/`        | chat panel, history menu, message, chips                      |
| `races/`        | race card, race form                                          |
| `settings/`     | profile form, goals form, Lyfta connection and sync           |

## States every screen must handle

Loading (skeletons shaped like the final content), empty (explains why and offers the next
action, for example "No events yet. Add one so your coach knows your goal."), error (an error toast saying what
failed, never inline text, a `role="alert"` block or a retry button; a part whose data failed renders
nothing or keeps its last data; query load errors are toasted once by the `QueryCache` `onError` in
`apps/web/src/providers/query-client.ts` with the query's `meta.errorMessage`, or "Could not load your data.",
and the query hash as toast id; only form field validation stays inline) and offline or stale (a muted "Updated 2 hours ago" line where sync matters).

## Copy rules

English, direct, no hype. Numbers use the shared formatters in
`packages/bff/src/core/utils/formatters.utils.ts`: pace as `m:ss /km`, durations as `h:mm:ss` or
`mm:ss`, distances in km with one decimal, loads in kg. A missing value renders as a dash or is
omitted, never as "N/A" text from the database.

Names and labels (exercises, activities, events, filter options, file names) are never cut with an
ellipsis (`truncate`, `line-clamp`): they wrap onto the next line (`break-words`) so the full name
is always readable. The only exceptions are the tiny calendar chips, the logs table and the coach
history and model captions, where the full text is one tap away.

## Smoke tests

Every element tested is located by `data-testid`. Target state: end-to-end smoke tests with page
objects in `e2e/pos/*.po.ts` (there is no `e2e` directory yet; today only unit and component tests
exist, and the mock data is gone). Initial flows: login success and failure, the calendar renders
activities from seeded data, create a race, save weekly goals.

## Dialogs and drawers

Two shared components cover every overlay, and they are the only ones a module may use:

| Case                                                         | Component                                                              |
| ------------------------------------------------------------ | ---------------------------------------------------------------------- |
| Confirming an action (delete, cancel, disconnect, one field) | `ConfirmDialog`: popup on desktop, `DrawerFormLayout` drawer on mobile |
| A form (several fields, create or edit)                      | `DrawerFormLayout` inside `Drawer` + `DrawerContent`                   |

Both share the look: bold display title, description, close button in the header, hairline
separators and a footer with Cancel plus the primary action. The base `Dialog*` and `Drawer*`
primitives are never composed directly in a module. If a case does not fit, extend the shared
component.
