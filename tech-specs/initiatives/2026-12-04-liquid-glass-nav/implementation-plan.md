# Liquid Glass Tab Bar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the CSS glass of the phone navigation bar with the Liquid Glass tab bar, Coach in the center.

**Architecture:** `AppShell` becomes a `GlassScene`, so the glass refracts the page. `MobileNav` renders a
controlled `GlassTabBar`: the app decides the selected tab, the library draws and animates it.

**Tech Stack:** Next.js 16.4, React 19.3, `@glass-sdk/liquid-glass` 0.0.3-beta.26, MapLibre 6, vite-plus tests.

**Spec:** `tech-specs/initiatives/2026-12-04-liquid-glass-nav/tech-spec.md`

## Global Constraints

- `@glass-sdk/liquid-glass` pinned to exactly `0.0.3-beta.26`. Light glass only.
- CSP: only `worker-src` changes, to `'self' blob:`. `script-src` still has no `blob:`.
- Desktop sidebar, destinations, More drawer and coach panel do not change.
- Test ids stay: `nav-mobile`, `nav-mobile-link-<route>`, `nav-coach`, `nav-more`.
- No commit unless the user asks. No dev server unless the user asks.

## Review Focus

- Tapping More while already on `/goals`: the drawer opens, although the selection does not change (Task 2).
- A page that belongs to no tab (an activity): the last tab stays selected (Task 2).
- A slow page load: the tapped tab stays selected until the route changes (Task 2).
- Closing the coach panel: the lens returns to the current page (Task 2).
- Glass unavailable (no WebGL, old Safari): every tab still shows its label and works (Task 2).

---

### Task 1: Library and CSP

**Files:** `package.json`, `src/lib/set-csp.ts`, `src/lib/__tests__/set-csp.test.ts`, `tech-specs/core/auth-security.md`

- [ ] **Step 1:** In `set-csp.test.ts`, rename the worker test to `runs workers from this origin and from blob URLs`
      and expect `worker-src 'self' blob:`. Run `pnpm test src/lib/__tests__/set-csp.test.ts`: FAIL.
- [ ] **Step 2:** Set `worker-src 'self' blob:;` with a comment naming the Liquid Glass renderer. Same command: PASS.
- [ ] **Step 3:** `pnpm add -E @glass-sdk/liquid-glass@0.0.3-beta.26`.
- [ ] **Step 4:** In `auth-security.md`, say why `blob:` is allowed, and that MapLibre keeps its own file.

### Task 2: The tab bar

**Files:**

- Rewrite: `src/components/mobile-nav.tsx`, `src/components/__tests__/mobile-nav.test.tsx`
- Create: `src/hooks/use-prefers-reduced-transparency.ts` (same shape as `use-prefers-reduced-motion.ts`)
- Modify: `src/components/app-shell.tsx`, `src/components/__tests__/app-shell.test.tsx`, `vitest.setup.ts`,
  `tech-specs/core/ux-design.md`

**Interfaces:** `MobileNav` props become
`{ items: MobileNavItem[]; isActive: (href: string) => boolean; moreActive: boolean; coachOpen: boolean; moreOpen: boolean; onCoach: () => void; onMore: () => void }`.

- [ ] **Step 1:** Stub `ResizeObserver` in `vitest.setup.ts` when jsdom lacks it.
- [ ] **Step 2:** Replace the bubble and drag tests. Selected means `aria-selected="true"`:
    - `navigates to the tapped tab and keeps it selected until the route changes`: `push` called with `/calendar`
    - `opens the coach` and `opens More`: the callback runs once, `push` is not called
    - `selects Coach while its panel is open and the page again after it closes`
    - `opens More again from a More destination`: `moreActive`, click `nav-more`, `onMore` called once
    - `keeps the last tab selected on a page without a tab`: `/calendar`, then nothing active
    - `keeps its labels without a glass scene`: the four labels are in `nav-mobile`
    - `draws a solid bar when transparency is reduced`: `nav-mobile` has `bg-card`
- [ ] **Step 3:** Run `pnpm test src/components/__tests__/mobile-nav.test.tsx`: FAIL.
- [ ] **Step 4:** Implement `MobileNav`. Selected value, first match wins: `coach` if `coachOpen`, `more` if
      `moreOpen`, the pending href, the active item, `more` if `moreActive`, the last selected tab, the first item.
    - `onValueChange` does not fire for the selected tab. Remember the value at `pointerdown` (capture) and, on
      `click` (capture), if the tab under the pointer already had that value, run its action. Find the tab with
      `closest('[data-value]')`, else by `clientX`: the library captures the pointer, and on iOS an overlay takes the touch.
    - Coach icon: one SVG with an ink disc and paper sparkles, `aria-label="Open coach chat"`, no text.
    - Keep the full prefetch: one inert, transparent `<Link prefetch={true}>` per item behind the bar
      (`router.prefetch` does not fetch the whole page).
    - Reduced transparency: `labelsInGlass={false}`, canvas hidden, `bg-card`, selected tab `bg-muted`.
- [ ] **Step 5:** In `AppShell`, make the root `<GlassScene appearance="light">` with the same classes and pass
      `coachOpen` and `moreOpen`.
- [ ] **Step 6:** Run `pnpm test src/components`: PASS. Update the navigation paragraph of `ux-design.md`.

### Task 3: The map under the glass

**Files:** `src/modules/activity/run-route-map.tsx`

- [ ] **Step 1:** Create the map with `canvasContextAttributes: { preserveDrawingBuffer: true }`, so its pixels can
      be read. In an effect on `[scene, ready]`, return `scene.addSource(map.current.getCanvas())`, with `scene` from `useGlassScene()`.
- [ ] **Step 2:** Run `pnpm test src/modules/activity`: PASS.

### Task 4: Verify

- [ ] **Step 1:** `pnpm fmt`, `pnpm check`, `pnpm knip`, `pnpm test`: all pass. Set the README row to Implemented.
- [ ] **Step 2:** With the user's yes to a dev server, at 375 px: glass draws, no CSP error in the console, tap and
      drag reach all five tabs, More reopens on `/goals`, the map shows through the bar.
- [ ] **Step 3:** Repeat the taps and drags in the iOS Simulator (touch takes another path there).
- [ ] **Step 4:** The user checks scrolling on a real iPhone. If it is not smooth, revert.
