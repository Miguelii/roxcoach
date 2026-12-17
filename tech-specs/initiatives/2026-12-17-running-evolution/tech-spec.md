# Running evolution

**Status:** implemented on 2026-12-17. Amends [dashboard-progress.md](../../core/dashboard-progress.md),
[ux-design.md](../../core/ux-design.md) and [athlete-races.md](../../core/athlete-races.md).

## Intent

The athlete wants to see their running evolution at a glance. Two gaps were left: the pace trend mixed easy
runs and intervals in one average, and the rules of the run types were only explained on the Goals page.

## Design

- **Pace trend**: one tab per run type. Each compares the last four complete weeks with the four before, so runs
  without heart rate can be compared too.
- **Run type rules**: folded under "How run types are set" in the weekly goals card and on the activity page.
- **Chart notes**: how to read the pace trend, the pace by zone and the training intensity opens from an info icon
  beside the title, so the cards stay short.

## Non-goals

- No migration, and no change to how runs are classified: types still use distance and pace only.
- No estimated race times, and no goal time without a race.
- No summary of the picked range: a "What changed" card was built and removed at the athlete's request.
- The Overview summary keeps its four weeks against the four before.
