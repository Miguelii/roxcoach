# Pace at the same effort over rolling four weeks

Status: implemented on 2026-12-16. Issue: [#32](https://github.com/Miguelii/roxcoach/issues/32).
Amends: [dashboard-progress.md](../../core/dashboard-progress.md).

Lines marked **(call)** were decided by the author of this document, not by the athlete.

## Intent

The athlete opens the Run tab and sees whether they are running faster at the same effort than a month
ago, so a change in the mix of easy and hard runs does not look like a change in fitness.

## Goals

- The "Pace by heart rate zone" card opens with the pace in the picked zone over the last four complete
  weeks, against the four before.
- It shows the dates, the difference, the runs and the minutes behind each number.
- Too little data is said in words, never as faster or slower.
- The "Pace trend" sentence stops claiming progress.

## Non-goals

- A new zone chart, or changes to the lines of the existing ones.
- The "Average heart rate" card.
- Correcting for terrain, heat or wind, or for where inside a zone the athlete ran.
- The progress summary of [#36](https://github.com/Miguelii/roxcoach/issues/36), which can reuse this data.

## Anti-goals

- A fitness verdict built on a few minutes of data.
- Averaging pace values: a short run must not weigh as much as a long one.

## Approaches

**Where the comparison sits**

1. **A summary of the picked zone above the chart (chosen by the athlete).** Answers at once, on a phone
   too. The card gets taller.
2. **A table with every zone, always visible.** Shows everything, but it is a lot of numbers on a phone
   and the zones with little data take the space of the answer.

**Where the numbers are computed**

1. **In `training.getRunProgress` (call).** It already reads the runs, their heart rate histograms and
   the zone bounds, and the four-week periods already exist (`rollingPeriods`). No new query.
2. **In the browser, from the weekly buckets.** They have no run count per zone, and no pace in a week
   with under 5 minutes in the zone, so the totals would be wrong.

## The card

```
Pace by heart rate zone          [Z1][Z2][Z3][Z4][All]

Z2 · 135 to 148 bpm
5:42 /km   0:08 faster
16 Nov to 13 Dec: 9 runs, 212 min
19 Oct to 15 Nov: 5:50 /km, 7 runs, 168 min

[the chart, as today]

The start of a run counts too, while your heart rate is still rising, so a low zone can look faster than it is.
Terrain, heat and wind can also change your pace.
Zones use your current max (190) and resting (52) heart rate.
```

- The summary replaces the current sentence, which compares averages of weekly averages. The picker, the
  zone it opens on and the chart stay as they are.
- Under "All" there is one short line per zone in the picker: "Z2 5:42 /km, 0:08 faster", or
  "Z4 Not enough data to compare". The two periods are named once above them. **(call)**
- The periods do not change with 3M, 6M or 1Y, which change only the chart and the zones offered.
- The difference has an arrow and the word "faster" or "slower", never color alone.
- Bounds read "up to 134 bpm" for Z1 and "from 176 bpm" for Z5.

## Rules

- **Periods**: the last four complete ISO weeks and the four before, in the athlete's timezone, the same
  as the training headline. The week under way never counts.
- **Pace**: total time in the zone divided by total distance in the zone, from the histograms.
- **Run that counts**: at least 1 minute in the zone (`MIN_ZONE_RUN_S`, 60). A shorter pass through the
  zone adds neither time, distance nor a run. **(call)**
- **Start of a run**: counts like the rest, chosen by the athlete after the check with real data. The heart
  rate lags at the start, so the first minutes of a fast run fall in a low zone and make it look faster
  than it is. The footnote says so. Skipping the first minutes was offered and turned down; a minimum of
  10 minutes per run was tried and left no zone to compare.
- **Minimum to compare**: 20 minutes (`MIN_ZONE_COMPARISON_S`, 1200) and 3 runs
  (`MIN_ZONE_COMPARISON_RUNS`) in the zone, in each period. 20 minutes is today's 5 per week, times
  four. Z5 will often not reach it. **(call)**
- **Difference**: worked out from the rounded paces on screen, so it always matches them. Up to 3 seconds
  (`PACE_STEADY_SECONDS`) reads "About the same".
- **Zones**: both periods use the bounds of the current profile. Changing the max or resting heart rate
  recalculates both.

| Case                                  | What the card says                                                                                                                  |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Both periods reach the minimum        | The pace, the difference, and the runs and minutes of each period                                                                   |
| One or both do not                    | "Not enough data to compare", the runs and minutes of each, and "Needs 20 min and 3 runs in each period." No pace and no difference |
| A period has no time in the zone      | The same, with "no runs in this zone" for that period                                                                               |
| No max or resting heart rate          | Today's notice with the link to Settings, now "to compare your pace at the same effort"                                             |
| Heart rates set, no run has zone data | "No zone data yet. Upload a run with heart rate to compare your pace at the same effort."                                           |

In the last two cases the distance, the pace trend and the training headline still work.

## Pace trend

The sentence becomes "Average pace 5:24 /km over 12 months, easy and hard runs together.", also as the
chart label. It uses the average pace of the range (total time over total distance). "Improved", "slowed"
and "held steady" go away. The chart does not change.

## Data

`RunProgressDTO` gains a comparison per zone: the dates of both periods and, for each zone and period, the
pace, the minutes and the runs, plus whether the minimum is met. It is null without zone bounds. It also
gains the max and resting heart rate used. No migration.

## Testing

- Weighted pace: a long and a short run at different paces give total time over total distance.
- The minimum at, just under and just over 20 minutes and 3 runs, in either period. A run with under 1
  minute in the zone.
- Runs on the first and last day of each period, and in the week under way. The same result for 3M, 6M
  and 1Y.
- Runs without a histogram, and no max or resting heart rate: no comparison, distance and pace intact.
- Other heart rates in the profile move both periods to the new bounds.
- The card: each row of the table, faster, slower and about the same, switching zones, "All".
- The pace trend sentence. By hand at 375 px and on desktop before it is called done.

## Left to the builder

File names, the exact shape of the new fields, and spacing.
