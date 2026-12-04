# Liquid glass tab bar

## Intent

Replace the CSS glass of the phone navigation bar with the tab bar of
[Liquid Glass](https://glassapp.dev/liquid-glass#tab-bar) (`@glass-sdk/liquid-glass`), whose selection
lifts into a lens that magnifies the icons and follows the finger.

## Goals

- The phone bar is their `GlassTabBar`, with the same five slots in the same order: Dashboard, Calendar,
  Coach (centered, filled), Integrations, More.
- Light glass only, like the rest of the app.

## Non-goals

- No change to the desktop sidebar, the destinations, the More drawer or the coach panel.
- No glass on other components (cards, buttons, switches).

## Approaches

1. **Coach beside the bar**, like the search button of their example. Uses the bar as it comes, changes
   our layout.
2. **Coach in the center, as a tab of the bar** (chosen by the user). Keeps our layout; the lens also
   passes over Coach, so the bar needs some adapting.
3. **Our own bar on a plain `GlassSurface`**. Keeps every current behavior, loses the lens, which is the
   point of the change.

## Design

- **Scene:** `AppShell` renders `GlassScene` (`appearance="light"`) as its root, so the glass refracts the
  page.
- **Selection:** Coach is selected while its panel is open, More while its drawer is open or the route is
  one of its destinations, otherwise the tab of the current route. A page that belongs to no tab (an activity) keeps the last one selected. Closing the panel or drawer returns the
  lens to the current page.
- **Drag:** releasing the lens on Coach or More opens it. Today a drop there snaps to a neighbour.
- **Coach icon:** one SVG holding both the ink disc and the sparkles, because the library draws the icons
  inside the glass, behind any CSS background. It keeps the "Open coach chat" accessible name.
- **Navigation:** their tabs are buttons, not links, so the bar navigates with the router and prefetches
  the three routes itself. Long press to open in a new tab is lost.
- **Map:** the run route map canvas is registered with the scene so that it can show through the glass. If
  it cannot be read, the page background color shows there.
- **Reduced transparency:** the bar stays a solid card with a solid selected tab.
- **Version:** pinned to exactly `0.0.3-beta.26`.

## Security: approved by the user

The library starts its renderer from a `blob:` worker. Our CSP has `worker-src 'self'`, which blocks it and
leaves only the plain translucent fallback. The change is `worker-src 'self' blob:` in
`src/lib/set-csp.ts`, with its test and `tech-specs/core/auth-security.md`. The added exposure is small,
because `script-src` already allows `'unsafe-inline'`: a script able to create such a worker can already run.

## Costs and risks

- About 80 KB gzip, mostly loaded after the page opens. Desktop downloads it too, although it shows no glass.
- Beta library, two months old.
- Scrolling must stay smooth on a real iPhone. If it does not, the change is reverted.

## Left to the builder

Sizes, spacing and label size of the tabs, and how the tests cover the bar without WebGL.
`tech-specs/core/ux-design.md` is updated in the same change as the code.
