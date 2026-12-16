# Highlighting the Current Record Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the all-time current record visually distinct without changing its marker shape.

**Architecture:** Share a result-matching helper between the chart and selected-result readout. Use the existing green chart color while preserving the marker shape, and include a green current-record marker in the shared chart legend.

**Tech Stack:** React, TypeScript, Recharts, Vitest, Tailwind CSS variables.

**Spec:** `tech-specs/core/dashboard-progress.md`, Personal bests card.

## Global Constraints

- Keep all code, identifiers, comments, and UI copy in English.
- Use `pnpm` and the existing Vite Plus test runner.
- Keep other period-best markers and the trend line blue, and preserve the current record's existing shape.
- Update the core spec with the marker and legend behavior.

## Review Focus

- A period-best result matching the all-time record must be the only current-record marker.
- If the all-time record is outside the displayed results, no chart point should be mislabeled.
- The legend must identify the new marker, while existing marker categories remain present.

---

### Task 1: Highlight the current record in the personal bests chart

**Files:**

- Modify: `apps/web/src/modules/dashboard/personal-bests/personal-best-marker.tsx`
- Modify: `apps/web/src/modules/dashboard/personal-bests/personal-bests-chart.tsx`
- Modify: `apps/web/src/modules/dashboard/personal-bests/personal-bests-card.tsx`
- Modify: `apps/web/src/modules/dashboard/personal-bests/personal-bests-utils.ts`
- Test: `apps/web/src/modules/dashboard/personal-bests/__tests__/personal-bests-chart.test.tsx`
- Test: `apps/web/src/modules/dashboard/personal-bests/__tests__/personal-bests-card.test.tsx`
- Test: `apps/web/src/modules/dashboard/personal-bests/__tests__/personal-bests-utils.test.ts`
- Modify: `tech-specs/core/dashboard-progress.md`
- Modify: `tech-specs/README.md`

**Interfaces:**

- Consumes: `PersonalBestDTO.best` and the period-best results already plotted from `PersonalBestDTO.points`.
- Produces: a current-record flag used only when a plotted result matches the all-time best, colored with `var(--color-green)` without changing its shape, and named "Current record" in the legend.

- [x] **Step 1: Add a chart test for the current-record marker**

Assert that the result-matching helper accepts the current result and rejects a different or missing one. In the chart, only the matching result has `data-current-record="true"`, its rendered marker has `fill="var(--color-green)"`, its original shape type is preserved, and no plotted marker is current when the all-time best is outside the range.

- [ ] **Step 2: Run the focused chart test and confirm it fails**

Run: `pnpm test -- apps/web/src/modules/dashboard/personal-bests/__tests__/personal-bests-chart.test.tsx`
Expected: FAIL because the chart does not yet expose a distinct current-record marker.
Not run: `pnpm` is unavailable in this session.

- [x] **Step 3: Add and render the dedicated marker**

Add a shared `isCurrentRecord(currentBest, result)` helper to `personal-bests-utils.ts`. Use it in the chart and `ResultPanel`; color matching markers green without changing their existing shape. Add `currentRecord` to the legend marker types and its label. Keep other markers and the trend line unchanged.

- [x] **Step 4: Assert the legend and update the core spec**

Extend the legend test to expect "Current record". Update the Personal bests card spec to describe the green chart marker and the selected-result icon, while retaining other marker descriptions. Add this plan to the initiatives table in `tech-specs/README.md`.

- [ ] **Step 5: Run the focused personal-bests tests**

Run: `pnpm test -- apps/web/src/modules/dashboard/personal-bests/__tests__/personal-bests-chart.test.tsx apps/web/src/modules/dashboard/personal-bests/__tests__/personal-bests-card.test.tsx`
Expected: PASS.
Not run: `pnpm` is unavailable in this session.
