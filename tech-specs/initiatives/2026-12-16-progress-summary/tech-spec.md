# Running progress summary that shows its evidence

Status: implemented on 2026-12-16, the check by hand in the app is pending. Issue: [#36](https://github.com/Miguelii/roxcoach/issues/36).
Amends: [dashboard-progress.md](../../core/dashboard-progress.md) and [ux-design.md](../../core/ux-design.md).

Lines marked **(call)** were decided by the author of this document, not by the athlete.

## Intent

The athlete opens the dashboard and sees in a few seconds whether their running is building, and how much
recorded data is behind that. Today the four-week comparisons of
[#31](https://github.com/Miguelii/roxcoach/issues/31) and [#32](https://github.com/Miguelii/roxcoach/issues/32)
are only in the Run tab, and the zone card never says that it leaves out runs without heart rate data.

## Goals

- A card in the Overview tab with volume, consistency and pace at the same effort over the last four
  complete weeks against the four before, with the dates.
- The card and the zone card say how many of the runs have heart rate data.
- No runs, no heart rate data and no heart rate settings each have their own words.

## Non-goals

- Race readiness. The issue asks to explain its states, but the card was removed on 2026-12-15, after the
  issue was written. Its criteria (thresholds, taper, its own 28-day window) no longer apply. **(call)**
- A score, a verdict, advice or an AI call.
- Bike and strength in this card.
- The average heart rate of the training headline, which also skips the runs without one. **(call)**

## Anti-goals

- Numbers that differ from the ones in the Run tab.
- Presenting a comparison built on part of the runs as if it covered all of them.

## Approaches

**Where the summary sits**

1. **Overview tab (chosen by the athlete).** It opens first and has no four-week comparison today. It loads
   more data.
2. **Top of the Run tab.** No extra data, but it repeats the numbers right below it.
3. **No summary.** Only the missing evidence is fixed, and the Overview still says nothing about progress.

**Where the data comes from**

1. **`training.getRunProgress`, the query of the Run tab (call).** It already has both comparisons, so the
   numbers always match, and opening the Run tab from the card is instant. It reads a year of runs for three
   lines.
2. **A new, smaller query for eight weeks.** Lighter, but one more procedure to keep in step and to refresh
   after every upload, sync and settings change.
3. **`training.getTriathlonProgress`.** One request, but the Bike tab would pay for it too.

## The card

```
RUNNING, LAST 4 WEEKS · 16 Nov to 13 Dec

Volume         148.0 km        +24.0 km (+19%) vs 124.0 km, 19 Oct to 15 Nov
Consistency    4 of 4 weeks    4 of 4 before
Pace in Z2     5:42 /km        0:08 faster in your most run zone

Heart rate data in 11 of 14 runs, 8 of 12 before.

See your running
```

- It sits beside the weekly goals on a wide screen and after them on a narrow one. The weekly volume chart of
  the Overview, which showed the same weeks again, is gone and the recent activities take the full width
  (decided by the athlete on 2026-12-16, after seeing the card).
- A row is one line (label, value, change) from 26rem inside the card and stacks below it. Nothing is cut.
- The periods never change with 3M, 6M or 1Y, so the card has no range control.
- **Volume** is the distance, with the same sentence as the training headline. **Consistency** is the
  number of weeks with a run.
- **Pace** shows one zone: among those with enough data to compare, the one with the most minutes over both
  periods (a tie goes to the lower zone). The rules and the words are the ones of the zone card. **(call)** The row
  says why that zone: "in your most run zone", with "with enough data" after it when a zone with more minutes
  cannot be compared (asked by the athlete on 2026-12-16).
- "See your running" opens the Run tab and keeps the range. The Run tab may open on another zone, since it
  picks its zone from the range. **(call)**
- While it loads, the card keeps its title and labels, with placeholders for the values. If the query
  fails, the global toast says so and the card is not drawn.

## What it says when data is missing

| Case                                               | Volume and consistency                                                | Pace                                                                                         |
| -------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| No run ever recorded                               | "Upload a run to see your running progress." is the whole card        | Not shown                                                                                    |
| No runs in the eight weeks, some before            | "0.0 km", "No recorded runs from 19 Oct to 15 Nov", "0 of 4 weeks"    | "No recorded runs in these weeks."                                                           |
| The first run is from after the first of the weeks | The sentence of the training headline, with no change and no "before" | As the rows below                                                                            |
| Runs, but no max or resting heart rate             | As usual                                                              | "Add your max and resting heart rate in Settings to compare your pace at the same effort."   |
| Runs, but none has heart rate data                 | As usual                                                              | "None of these runs has heart rate data."                                                    |
| Some heart rate data, below the minimum            | As usual                                                              | "Not enough data to compare. Needs 20 min and 3 runs in each period.", and the coverage line |
| Enough data                                        | As usual                                                              | The pace, the change and the coverage line                                                   |

## Coverage

- A run has heart rate data when its stored heart rate histogram has at least one entry. A histogram never
  computed and an empty one both count as without data.
- The total is the number of runs the card already counts (not deleted, with a distance and a moving time).
- The line is always shown next to a comparison, also when every run has data. Low coverage does not hide the
  comparison: the minimum of 20 minutes and 3 runs still decides. **(call)**
- A period without runs is left out of the line, so it never reads "0 of 0".

## Fixes in the Run tab

- The zone card gains the same coverage line, for one zone and under "All".
- A period without any heart rate data reads "no heart rate data in 12 runs" instead of "no runs in this
  zone", and a period without runs reads "no recorded runs".
- A range without runs, when there are older ones, reads "No recorded runs in the last 3 months. Pick a longer
  range or upload a run." For 1Y it leaves out the longer range. "Upload a run to see your pace." stays for an
  athlete with no run at all.

## Data

`RunProgressDTO` gains, for each period, the number of runs with heart rate data, and whether the athlete has
any run. Both come from what the service already reads. No migration and no new query. The server prefetches
the run progress for the Overview tab too, in parallel with the rest.

## Testing

- Coverage: no histogram, an empty one, a run without distance, and runs on the edges of each period.
- The zone of the card: the most minutes, a tie, only one comparable, none comparable.
- Every row of the table, and the same card for 3M, 6M and 1Y.
- The three texts of the zone card for a period with nothing in the zone, and the three of an empty range.
- The Overview loads the run progress, and the Bike tab still does not.
- By hand at 375 px and on desktop before it is called done.

## Left to the builder

File names, the exact shape of the new fields, and spacing.
