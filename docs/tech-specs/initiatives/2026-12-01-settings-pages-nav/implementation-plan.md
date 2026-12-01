# Goals and Integrations Pages, Mobile "More" Navigation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move Goals and Integrations out of the Settings tabs into `/goals` and `/integrations`, and change the phone bottom bar to Dashboard, Calendar, Coach, Integrations, More.

**Architecture:** Two thin App Router pages reuse the existing `GoalsTab` and `IntegrationsTab`. Nav items are split into desktop, mobile bar and "More" lists in `app-nav-items.ts`. `MobileNav` gains a fifth action slot (More) that opens a drawer built on an extended `DrawerFormLayout`.

**Tech Stack:** Next.js App Router, React, Tailwind, shadcn on base-ui, vite-plus tests (`pnpm test`).

**Spec:** `docs/tech-specs/initiatives/2026-12-01-settings-pages-nav/tech-spec.md`

## Global Constraints

- All copy and identifiers in English. No em-dashes anywhere.
- `@/` imports only, `type Props` for props, types at the top of the file, `cn()` for classes, semantic tokens.
- Tests locate elements by `data-testid` only.
- Every commit passes `pnpm fmt`, `pnpm check`, `pnpm knip`; run `pnpm test` before committing.
- Drawers go through `DrawerFormLayout`; extend it rather than bypassing it.

## Review Focus

- Old bookmarks `/settings?tab=goals` and `/settings?tab=integrations` must land on the new pages (Task 1 test).
- An unknown `?tab=` value on `/settings` falls back to Profile, not a redirect (Task 1 test).
- On `/races/<id>` (a nested Events route) the phone bubble sits on More (Task 4 test).
- Dragging the bubble onto the More or Coach slot must navigate to a route slot, never open the drawer (Task 4 test).
- Tapping a link in the More drawer closes the drawer (Task 4 test).

---

### Task 1: Goals and Integrations pages, trimmed Settings

**Files:**

- Create: `src/app/(app)/goals/page.tsx`, `src/app/(app)/integrations/page.tsx`
- Create: `src/modules/settings/utils.ts`
- Modify: `src/app/(app)/settings/page.tsx`, `src/modules/settings/settings-view.tsx`, `src/modules/settings/settings-tabs.tsx`
- Modify: `src/_bff/core/constants/auth.constants.ts` (add `'/goals'`, `'/integrations'` to `PROTECTED_PATHS`)
- Test: `src/modules/settings/__tests__/utils.test.ts`, `src/modules/settings/__tests__/settings-tabs.test.tsx`, `src/_bff/core/helpers/__tests__/auth-redirect.helper.test.ts`

**Interfaces:**

- Produces: `legacySettingsTabPath(tab: string | undefined): '/goals' | '/integrations' | null`

- [ ] **Step 1: Write failing tests**
    - `utils.test.ts`: `legacySettingsTabPath('goals')` is `'/goals'`, `('integrations')` is `'/integrations'`, `('profile')`, `('dashboard')`, `('nope')`, `(undefined)` are `null`.
    - `settings-tabs.test.tsx`: `settings-tab-goals` and `settings-tab-integrations` are absent; `initialTab="goals"` opens Profile.
    - `auth-redirect.helper.test.ts`: the `PROTECTED_PATHS` expectation includes `'/goals'` and `'/integrations'`.
- [ ] **Step 2: Run `pnpm test`**, expect those to FAIL.
- [ ] **Step 3: Implement**
    - `legacySettingsTabPath` in `src/modules/settings/utils.ts`.
    - `SettingsTabs` and `SettingsView` drop the `goals` and `integrations` props and triggers (`TabValue = 'profile' | 'dashboard'`).
    - `settings/page.tsx` `SettingsWithTab`: if `legacySettingsTabPath(tab)` is not null, `redirect()` (from `next/navigation`) to it.
    - `goals/page.tsx`: `metadata = { title: 'Goals' }`, `<main className="main-container-lg"><div className="space-y-6"><h1 className="type-title">Goals</h1><GoalsTab /></div></main>`. Same for `integrations/page.tsx` with `IntegrationsTab` and title `Integrations`.
- [ ] **Step 4: Run `pnpm test`**, expect PASS.
- [ ] **Step 5: Commit** `feat(settings): move goals and integrations to their own pages`

### Task 2: Nav item lists, desktop sidebar and links

**Files:**

- Modify: `src/components/app-nav-items.ts`, `src/components/app-shell.tsx`
- Modify: `src/components/sync-integrations.tsx:115-120`, `src/modules/dashboard/progress/strength-progress-view.tsx:72`, `src/modules/dashboard/weekly-goals-card-view.tsx:166`
- Test: `src/components/__tests__/app-shell.test.tsx`, existing tests of the three modified links

**Interfaces:**

- Produces (in `app-nav-items.ts`, replacing `PRIMARY_NAV_ITEMS`):
    - `DESKTOP_NAV_ITEMS: NavItem[]` = Dashboard `/dashboard`, Calendar `/calendar`, Events `/races`, Goals `/goals` (`IconTarget`), Integrations `/integrations` (`IconPlugConnected`)
    - `MOBILE_BAR_ITEMS: NavItem[]` = Dashboard, Calendar, Integrations
    - `MORE_NAV_ITEMS: NavItem[]` = Events, Goals, Settings
    - `SETTINGS_NAV_ITEM: NavItem` = `{ href: '/settings', label: 'Settings', Icon: IconSettings, testId: 'nav-settings' }`

- [ ] **Step 1: Write failing tests**
    - `app-shell.test.tsx`: `nav-desktop` contains Dashboard, Calendar, Events, Goals, Integrations in that order and not Settings; `nav-settings` has `href="/settings"` and is outside `nav-desktop`.
    - Sync popover empty link `sync-integrations-settings` has `href="/integrations"` and text `Connect one in Integrations`; weekly goals link has `href="/goals"`.
- [ ] **Step 2: Run `pnpm test`**, expect FAIL.
- [ ] **Step 3: Implement** the lists; sidebar maps `DESKTOP_NAV_ITEMS` (plus `LOGS_NAV_ITEM` for admins); render `SETTINGS_NAV_ITEM` as a ghost-styled link in the sidebar footer above Log out, active styling when `isActive('/settings')`. Update the three links (strength empty state href only).
- [ ] **Step 4: Run `pnpm test`**, expect PASS.
- [ ] **Step 5: Commit** `feat(nav): list goals and integrations in the sidebar`

### Task 3: `DrawerFormLayout` without a footer

**Files:**

- Modify: `src/components/ui/drawer-form-layout.tsx`
- Test: `src/components/ui/__tests__/drawer-form-layout.test.tsx` (create)

**Interfaces:**

- Produces: `primaryAction?: ReactNode`, `cancelTestId?: string`. When `primaryAction` is undefined the footer (`drawer-form-footer`) is not rendered. Existing callers unchanged.

- [ ] **Step 1: Write failing tests**: without `primaryAction`, `drawer-form-footer` is absent and children render; with it, footer and cancel button render as before.
- [ ] **Step 2: Run `pnpm test`**, expect FAIL.
- [ ] **Step 3: Implement** the optional footer.
- [ ] **Step 4: Run `pnpm test`**, expect PASS.
- [ ] **Step 5: Commit** `feat(ui): let DrawerFormLayout render without a footer`

### Task 4: Mobile bar with More and its drawer

**Files:**

- Create: `src/components/more-nav-drawer.tsx`
- Modify: `src/components/mobile-nav.tsx`, `src/components/app-shell.tsx`
- Test: `src/components/__tests__/mobile-nav.test.tsx`, `src/components/__tests__/more-nav-drawer.test.tsx` (create), `src/components/__tests__/app-shell.test.tsx`

**Interfaces:**

- Consumes: `MOBILE_BAR_ITEMS`, `MORE_NAV_ITEMS` (Task 2); optional footer (Task 3).
- Produces:
    - `MobileNav` props: `{ items: MobileNavItem[]; isActive: (href: string) => boolean; onCoach: () => void; onMore: () => void; moreActive: boolean }`. Slots: items[0], items[1], Coach, items[2], More (`data-testid="nav-more"`, `aria-label="Open more"`, `IconDots`, label `More`).
    - `MoreNavDrawer` props: `{ open: boolean; onOpenChange: (open: boolean) => void; items: NavItem[]; isActive: (href: string) => boolean; isLoggingOut: boolean; onLogout: () => void }`. `Drawer` + `DrawerContent data-testid="more-nav-drawer"` + `DrawerFormLayout` (title `More`, description `Events, goals and settings.`, close test id `more-nav-close`, no `primaryAction`). Children: one link per item with test id `more-nav-<href without slash>` and `aria-current` when active, then a Log out button `logout-button-drawer`.

- [ ] **Step 1: Write failing tests**
    - `mobile-nav.test.tsx` (update `ITEMS` to three entries): clicking `nav-more` calls `onMore`; with `moreActive` true and no item active, `nav-mobile-bubble` transform is `translate3d(400%,0,0)`; with `items[2]` active it is `translate3d(300%,0,0)`; a drag released over slot 4 calls `router.push(items[2].href)` and not `onMore`.
    - `more-nav-drawer.test.tsx`: renders `more-nav-races`, `more-nav-goals`, `more-nav-settings` with matching hrefs; clicking a link calls `onOpenChange(false)`; clicking `logout-button-drawer` calls `onLogout`.
    - `app-shell.test.tsx`: `logout-button-mobile` no longer exists (replace the old mobile logout tests with the drawer button); on pathname `/races/abc` the bubble is on the More slot; clicking `nav-more` shows `more-nav-drawer`.
- [ ] **Step 2: Run `pnpm test`**, expect FAIL.
- [ ] **Step 3: Implement**
    - `mobile-nav.tsx`: keep `SLOT_COUNT = 5`, `COACH_SLOT = 2`, add `MORE_SLOT = 4`. Route slots are `[0, 1, 3]`; `nearestItemIndex` maps slot 2 to the nearer of index 1 or 2 (as today) and slot 4 to index 2. Bubble shows at `MORE_SLOT` when `currentIndex < 0 && moreActive`. Dragging may start from the More slot.
    - `app-shell.tsx`: `moreOpen` state; `moreActive = MORE_NAV_ITEMS.some((item) => isActive(item.href))`; render `MoreNavDrawer` with `onLogout` that closes the drawer and runs the existing logout; remove `MobileLogoutButton` from the phone header.
- [ ] **Step 4: Run `pnpm test`**, expect PASS.
- [ ] **Step 5: Commit** `feat(nav): add More drawer to the phone bar`

### Task 5: Specs

**Files:**

- Modify: `docs/tech-specs/core/ux-design.md`, `docs/tech-specs/core/dashboard-progress.md`, `docs/tech-specs/initiatives/2026-11-27-weekly-goals/tech-spec.md`, `docs/tech-specs/core/auth-security.md` (only if it lists protected paths)

- [ ] **Step 1:** Replace every mention of the Goals or Integrations settings tab and of the old phone bar with the new pages and the bar described in the spec. Check with `grep -rn "tab=goals\|tab=integrations\|Integrations tab\|Goals tab" docs/tech-specs` returning only the new design doc.
- [ ] **Step 2:** Run `pnpm fmt && pnpm check && pnpm knip && pnpm test`, all green.
- [ ] **Step 3: Commit** `docs: goals and integrations pages, More navigation`
