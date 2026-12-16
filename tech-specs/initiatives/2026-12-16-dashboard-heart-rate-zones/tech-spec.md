# Heart rate zones on the dashboard

## Intent

Give athletes a quick reference for their personal heart rate zone ranges and explain how those
ranges are calculated, so they can understand their zones without leaving the dashboard.

## Goals

- Add a standalone Heart rate zones section to the Triathlon dashboard's Overview tab, after the
  weekly goals and running summary.
- Show all five zones with their existing names and profile-specific inclusive bpm bounds.
- Explain the Karvonen heart rate reserve formula, fixed 60%, 70%, 80% and 90% zone floors,
  whole-bpm rounding, Z1 below the Z2 floor, and the unbounded upper end of Z5.
- Keep the reference visible when the selected progress range has no runs.
- When max or resting heart rate is missing or invalid, link to Settings instead of displaying
  misleading ranges.

## Non-goals

- Change the zone algorithm, profile fields, training charts, or activity details.
- Add zone references to the Bike or Strength views.
- Add configurable zones or per-sport zone models.

## Constraints

- Reuse `zoneBoundsBpm` and the existing `HR_ZONES` definitions. Do not duplicate thresholds or
  compute bounds in the UI.
- Follow the dashboard's existing card and Settings-link patterns.
- Keep the dashboard-progress core spec current.

## Approaches

- **Standalone section in the Overview tab (chosen):** keeps a persistent reference and a short
  method explanation separate from the chart's period-specific progress. It remains useful without
  runs in the selected range.
- **Extend the existing pace-by-zone chart:** colocates context, but mixes a permanent reference
  with period-specific chart content and leaves the reference hidden in the no-zone-data state.

## Behavior

For each zone, show its name and the bounds produced by the shared HR-zone helper. The floor for
Z2 through Z5 is `round(restingHr + percent * (maxHr - restingHr))`. Each zone's upper bound is one
bpm below the next zone's floor. Z1 begins at 0 bpm and ends below Z2; Z5 has no upper bound.

Each zone reads as a level: badge, name, prominent bpm range and a five-segment intensity meter. All
tiles have the same size and neutral background, and only the badge has color. The levels are rows on
a phone and five equal columns on a wide card. They show
intensity only, not achievements or time in zone. The calculation sits in a closed disclosure,
"How your zones are calculated", so the ranges stay the focus.

The Overview tab shows the reference after the weekly goals and running summary. It remains visible
when the selected range has no runs and links to Settings instead of showing ranges when either
profile value is missing or invalid. The Run tab keeps the pace-by-zone chart and does not show the
reference card.
