# Training volume over rolling four weeks

Status: approved on 2026-12-16, not implemented yet. Issue: [#31](https://github.com/Miguelii/roxcoach/issues/31).
Amends when implemented: [dashboard-progress.md](../../core/dashboard-progress.md) and [ux-design.md](../../core/ux-design.md).

Lines marked **(call)** were decided by the author of this document, not by the athlete.

## Intent

The athlete opens the Run tab and sees at once whether their running is building: the last four
complete weeks against the four before. Today the training headline compares the week under way with a
complete one, so most days it reads as a drop.

## Goals

- The training headline opens on the last four complete weeks, with the change against the four
  before, for distance, time and number of runs.
- The weekly bars get a line with the average of four weeks.
- The week under way is shown apart and is never compared with a complete week.
- Little history, and no runs to compare with, are said in words and never give a misleading number.

## Non-goals

- Pace trend, pace by heart rate zone and average heart rate. Pace at the same effort is
  [#32](https://github.com/Miguelii/roxcoach/issues/32), the next initiative, which reuses these periods.
- The weekly volume card of the Overview and Bike tabs, which keeps comparing with the previous week.
- A verdict or advice ("too much, too soon"), and weekly goals in this card.

## Anti-goals

- Reading the week under way as a drop.
- Green for more and red for less: less volume is right before a race.
- Calling an empty week rest. The app only knows that nothing was recorded.

## Approaches

**What the card leads with**

1. **The last four weeks (chosen by the athlete).** Answers the question at once. The week under way
   stops being the large number, but the Overview tab already opens with it.
2. **The week, with the comparison under the chart.** Changes less, but the answer sits at the bottom
   of the card, below the chart on a phone.
3. **A new card.** Repeats the same numbers, and the issue asks to extend what exists.

**Where the numbers are computed**

1. **In `training.getRunProgress` (call).** The server already sums the weeks. It also reads the three
   weeks before the range, so the average line starts with the first bar.
2. **In the browser, from the weeks it has.** No change to the query, but the first three weeks of
   every range would have no average.

## Periods

- Weeks are ISO weeks (Monday to Sunday) in the athlete's timezone, as today.
- **Last four weeks**: the four complete weeks before the week under way. **Four weeks before**: the
  four before those. On Wednesday 16 Dec 2026: 16 Nov to 13 Dec against 19 Oct to 15 Nov.
- The periods do not depend on 3M, 6M or 1Y, which change only the chart. The shortest range (13
  weeks) already holds both.
- The same runs count as today: not deleted, with a distance and a moving time.

## The card

```
[Distance] [Time] [Runs]                [3M] [6M] [1Y]

LAST 4 WEEKS · 16 Nov to 13 Dec                  [<] [>]
148.0 km
+24.0 km (+19%) vs 124.0 km, 19 Oct to 15 Nov
37.0 km a week. Ran in 4 of 4 weeks, 4 of 4 before.

weekly bars, and the line of the 4-week average
[legend] 4-week average   [legend] This week so far

This week so far: 12.3 km

Distance 148.0 km | Time 13h 20m | Runs 14 | Avg pace 5:24 /km | Avg HR 152 bpm
```

- **Metric tabs** change the large number, the change, the weekly mean, the bars, the line and "This
  week so far". A mean number of runs has one decimal ("3.5 runs a week").
- **Bars**: the four weeks of the last period are dark, the others muted. The week under way has a
  dashed outline in every view, so it never looks like a finished week. **(call)**
- **Line**: each complete week shows the mean of itself and the three weeks before. An empty week
  counts as zero. There is no line before the athlete has four weeks of history, nor over the week
  under way.
- **Picking a week** (tap a bar, or the arrows) shows that week as today: its dates, its values and
  the change against the week before. A complete week with no runs reads "No recorded runs". The week
  under way reads "This week so far" and has no change.
- **Going back**: a "Last 4 weeks" button appears while a week is picked. The previous arrow goes from
  the four weeks to the week under way, then to older weeks, and the next arrow undoes that. **(call)**
- **The five values at the bottom** are the totals and averages of what is shown, four weeks or one. The
  average heart rate (added at the athlete's request) is weighted by moving time and
  reads "-" when no run has one.

## Change and missing history

| Case                                                 | What the card says                                                                                      |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Both periods have runs                               | The change with its unit and percentage: "+24.0 km (+19%) vs 124.0 km, 19 Oct to 15 Nov"                |
| Both show the same value                             | "Same as 19 Oct to 15 Nov"                                                                              |
| No runs in the four weeks before                     | "No recorded runs from 19 Oct to 15 Nov", with no change and no percentage                              |
| No runs in the last four weeks, some before          | "0.0 km" and the change (-100%)                                                                         |
| The first run is from after the first of the 8 weeks | "Your first run here is from 3 Nov 2026, so there are not 8 full weeks to compare yet.", with no change |
| No runs in the week under way                        | "This week so far: no recorded runs"                                                                    |

- The first run is the oldest one that is not deleted, whatever the range. A first run in the middle of
  the first of the 8 weeks counts as full history. **(call)**
- The change is worked out from the values on screen, so it always matches them. The percentage is a
  whole number.
- A missing sync in the middle cannot be detected, so the copy always says "recorded".

## Accessibility and phone

- The chart label says it in a sentence: "Distance per week. Last 4 weeks, 16 Nov to 13 Dec: 148.0 km,
  24.0 km more than 19 Oct to 15 Nov."
- The change has a sign, an arrow and text, never color alone. The line and the dashed bar are named in
  a legend.
- Everything wraps at 375 px, nothing is cut, and buttons are at least 44 px tall.

## Data

- `training.getRunProgress` gains the two periods (dates, distance, moving time, runs, weeks with
  runs, average heart rate), the date of the first run, and the four-week average of each weekly bucket.
- The weeks read before the range feed only the average. They are not drawn, and they do not change
  the pace, zone and heart rate charts nor the empty state.
- One more query, for the date of the first run, always filtered by `user_id`. No migration.

## Testing

- Periods on a Monday, a Sunday, over the turn of the year and in a year with 53 weeks.
- The same periods for 3M, 6M and 1Y. The average of the first bar, with empty weeks, and before four
  weeks of history.
- Every row of the table above, for the three metrics.
- The card: opens on the four weeks, tabs, picking a week, going back, arrows at both ends.
- The query of the first run filters by user and ignores deleted runs.
- By hand on a phone width and on desktop before it is called done.

## Left to the builder

File names, the shape of the new fields, and how the bars and the line are drawn together.
