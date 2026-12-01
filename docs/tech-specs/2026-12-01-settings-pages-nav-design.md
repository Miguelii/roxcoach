# Goals and Integrations pages, mobile "More" navigation

## Intent

Goals and Integrations are used often enough to deserve their own pages instead of tabs inside
Settings. Integrations is used the most and must stay one tap away on the phone bottom bar.

## Goals

- `/goals` and `/integrations` are standalone pages.
- `/settings` keeps only the Profile and Dashboard tabs.
- Phone bottom bar: Dashboard, Calendar, Coach, Integrations, More.
- Desktop sidebar lists every destination directly.

## Non-goals

- No change to the goals form, the integrations panel, their data or the backend.
- No new destinations beyond the two pages.

## Approaches

1. **Account menu in the top bar** (Goals and Settings behind an avatar, Events kept on the bar).
   Keeps Events one tap away, hides Goals in a header menu.
2. **"More" tab on the bottom bar** (chosen). Events, Goals, Settings and Log out live in a drawer
   opened from the last slot. Clean header, one consistent place for secondary destinations; Events
   loses its direct slot.
3. **Settings hub** (Settings tab lists sub pages). Rejected: Integrations must be on the bar.

The user picked approach 2.

## Design

### Routes

- `src/app/(app)/goals/page.tsx` renders the current `GoalsTab` with a page title.
- `src/app/(app)/integrations/page.tsx` renders the current `IntegrationsTab` with a page title.
- `/settings` tabs: `profile`, `dashboard`. `?tab=goals` redirects to `/goals`, `?tab=integrations`
  to `/integrations`.
- `/goals` and `/integrations` join `PROTECTED_PATHS`.

### Phone bottom bar

- Slots: Dashboard, Calendar, Coach (centre action), Integrations, More.
- More is an action like Coach: it opens a drawer (`DrawerFormLayout`) with links to Events, Goals,
  Settings and a Log out button. Choosing a link closes the drawer.
- The bubble sits on More while the route is one of the drawer destinations. Dragging the bubble
  snaps only to route slots (Dashboard, Calendar, Integrations), never to Coach or More.
- The phone top bar loses its Log out button (Log out moves into the drawer) and shows only the logo.

### Desktop sidebar

- Primary list: Dashboard, Calendar, Events, Goals, Integrations (plus Logs for admins).
- Settings moves to the sidebar footer, next to the Coach toggle and Log out.

### Integrations tabs

- `/integrations` shows one tab per integration (Lyfta, Zepp) instead of stacked cards, so the athlete
  sees what exists and goes straight to one. Each trigger has a status dot (connected or not, from the
  same `getConnectionStatus` queries as the cards, hidden while loading).
- `?tab=zepp` opens Zepp; an unknown or missing value opens Lyfta. Panels mount on first open and stay
  mounted, like the Settings tabs.

### Links

- Sync popover empty state ("Connect one in Settings") and strength progress empty state
  ("Sync Lyfta") point to `/integrations`, with copy that names Integrations.
- Weekly goals card link points to `/goals`.
- Heart rate zones link stays on `/settings` (max and resting HR live in Profile).

### Specs to update

`ux-design.md`, `dashboard-progress.md`, `2026-11-27-weekly-goals-design.md`, `auth-security.md`
if it lists protected paths.

## Left to the builder

- Icons for Goals (`IconTarget`), Integrations (`IconPlugConnected`) and More (`IconDots`).
- Where the redirect lives (the settings page server component is the natural place).
