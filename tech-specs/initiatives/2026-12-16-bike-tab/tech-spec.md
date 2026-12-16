# Bike tab with the cards of the Run tab

Status: implemented (approved on 2026-12-16). The records of the rides stored before it need one run of
`tools/backfill-best-efforts.ts`.
Amends: [dashboard-progress.md](../../core/dashboard-progress.md), [manual-upload.md](../../core/manual-upload.md),
[zepp.md](../../core/zepp.md) and [ux-design.md](../../core/ux-design.md).

Lines marked **(call)** were decided by the author of this document, not by the athlete.

## Intent

The athlete wants to follow the bike the way they follow the run: the same cards, with the data of their rides
only. Today the Bike tab has one weekly distance chart and the recent rides.

## What the Bike tab shows

```
Personal bests        20K | 40K | 60K | 90K   (time and km/h)
Last 4 weeks          Distance / Time / Rides, one bar per week
Average speed (km/h)  |  Recent rides
Average heart rate
```

- **Personal bests**: the fastest 20, 40, 60 and 90 km inside a ride. 20 km is the bike leg of a sprint
  triathlon, 40 km the Olympic one and 90 km the 70.3 one; 60 km is a step between them. Stops count in the time,
  as in the Run tab. Races store only their total time, so a ride distance has no race result and no goal: the
  tile shows the average speed where a running tile shows the gap to the goal.
- **Last 4 weeks**: the card of the Run tab with "Rides" for "Runs" and "Avg speed" for "Avg pace".
- **Average speed**: distance over moving time per week, in the place of the pace trend. No goal line.
- **Recent rides** and **Average heart rate**: the cards of the Run tab.
- No "Pace by heart rate zone" card. On a bike the speed at a heart rate follows the hills and the wind more
  than the fitness: in the real ride of `mocks/zepp_ride_detail_mock.json` the average was 21.7 km/h at 90 to 99
  bpm and 18.4 km/h at 120 to 129 bpm. Power by zone would make sense with a power meter.
- The weekly distance chart against the goal leaves the Bike tab. The weekly bike goal stays in the goals card of
  the Overview.

## Rules

- Both tabs share the calculations and the cards. Only the copy, the units and the limits depend on the sport.
- The search for records has its own limits per sport. A run breaks at more than 36 km/h between two points and
  ignores an effort faster than 2:30 /km. A ride breaks at more than 90 km/h and ignores an effort faster than
  60 km/h. **(call)** With the limits of a run, every effort over 24 km/h would be lost.
- Only rides with a GPS track have records, as with runs. Indoor rides are not rides in Roxcoach (category
  `other`), so they count nowhere in this tab.
- The records of the rides already stored are written once by `tools/backfill-best-efforts.ts`. The owner
  approves that run, since it writes to the real database.
- `training.getTriathlonProgress` only had the rides of the old chart and the next event, so it is replaced by
  `training.getRideProgress` and `training.getNextRace`. **(call)**

## Approaches

- **Shared cards and calculations, with the sport as a parameter (chosen)**: one place to fix each rule. It costs
  neutral names in the shared types (`sessions` instead of `runs`).
- **A copy of each card for the bike**: no change in the Run tab, but every later fix has to be made twice.

## Not in scope

Race results and goals for a ride distance, power, and any change to what the Run tab shows.
