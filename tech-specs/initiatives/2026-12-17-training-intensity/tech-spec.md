# Training intensity

**Status:** approved by the athlete on 2026-12-17. Amends [dashboard-progress.md](../../core/dashboard-progress.md).

## Intent

The athlete finds the "Average heart rate" chart of the Run tab of little use: an average of 150 bpm can be one
steady run or a mix of very easy and very hard ones. The question to answer is "is my training well dosed?":
how much of the running time is easy, moderate and hard, and how that changes over the months. The idea comes
from the four-week intensity distribution of the COROS Training Hub.

## Goals

- A "Training intensity" card takes the place of "Average heart rate" in the Run tab, full width.
- It reads in seconds on a phone: three numbers first, then the trend.
- It uses the stored heart rate histograms and the current zones. No migration, no new storage.

## Non-goals

- The Bike tab keeps its average heart rate chart. The pace trend stays as it is.
- No training load, VO2 max or predicted race time.
- The coach does not get this data.

## Anti-goals

- A verdict. 80% easy is a common rule of thumb, not a target the athlete set.

## Approaches

| Approach                                            | Trade-off                                                                                   | Decision   |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------- |
| A. Minutes per week, stacked                        | Shows volume too, but shares are hard to compare, and the headline already shows the volume | Rejected   |
| **B. Share of the last four weeks, one bar a week** | One hard run does not distort it, but a change takes some weeks to show in full             | **Chosen** |
| C. Two bars, last four weeks and the four before    | Fastest to read, but hides the trend. B keeps its numbers at the top                        | Rejected   |

The athlete chose B with the 80% line on 2026-12-17, from a mockup.

## Design

```
Training intensity                              [3M | 6M | 1Y]
Last 4 weeks against the 4 before

Easy Z1-Z2        Moderate Z3       Hard Z4-Z5
84%               9%                7%
76% before        14% before        10% before

100% | hard
     | moderate
 80% | - - - - - - - - - - - - -
     | easy
  0% +--------------------------
```

- **Groups:** easy is Z1 and Z2, moderate is Z3, hard is Z4 and Z5, with the zones of the current profile.
- **Bars:** one per week of the range. Each is the share of time in that week and the three before it: total time
  per group over total time, never a mean of percentages. Only complete weeks: the week under way has no bar, so
  the last bar always equals the numbers at the top.
- **Numbers:** the last four complete weeks and the four before. They do not change with the range.
- **80% line:** dashed, explained in the footnote.
- **Tooltip:** the dates of the four weeks and the three percentages.
- **Footnote:** "Each bar is that week and the three before it. The dashed line marks 80% easy, a common rule of
  thumb. Runs without heart rate are left out."

### Calls made by the author (to be checked)

- A four-week window needs 20 minutes and 3 runs with heart rate (the minimum of the zone comparison). Below it
  the week has no bar. Without enough in the last four weeks, "Not enough data to compare. Needs 20 min and 3 runs
  in each period." takes the place of the numbers; without enough in the four before, only the "before" line is left out.
- The card is hidden without heart rates in the profile or without any bar in the range. The zone card above
  already explains both and links to Settings.
- Percentages are whole numbers that always add up to 100 (largest remainder).
- Changed on 2026-12-17 after the athlete saw it with real data: each bar has one segment per zone, in the zone
  colors used everywhere else (`ZONE_STYLES`), instead of three steps of blue. The numbers at the top keep the three
  groups, each marked with the colors of its zones.
- Moved above "Pace by heart rate zone" on 2026-12-17, as the athlete asked. The loading state reserves its place.

## Technical outline

- `RunProgressDTO` gains `intensity`, null without zones: the `recent` and `previous` shares per zone and one entry per week
  of the range, each null below the minimum. A new pure helper in the `training` module builds it from
  `zoneTotalsOf` and `rollingPeriods`. The service already reads the three weeks before the range.
- A new card and a Recharts stacked bar chart, loaded lazily, in `apps/web/src/modules/dashboard/progress/`.
  `HeartRateCard` stays for the Bike tab.

## Testing

- Helper: grouping, time weighting, the window across the start of the range, the week under way left out, the
  minimum, runs without a histogram, rounding to 100, no zones.
- Card: numbers, missing "before", not enough data, hidden card, and no average heart rate in the Run tab while the
  Bike tab keeps it.

## Left to the builder

File names, the DTO field names and the bar spacing at 52 weeks on a phone.
