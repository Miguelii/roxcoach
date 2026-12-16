/* oxlint-disable max-lines, import/max-dependencies -- the activity page composes all its sections in one view */
// oxlint-disable max-lines-per-function
import Link from 'next/link'
import type { ReactNode } from 'react'
import { IconArrowLeft, IconArrowsLeftRight } from '@tabler/icons-react'
import { HYROX_STATION_LABELS } from '@roxcoach/bff/core/constants/hyrox.constants'
import {
    formatClock,
    formatDuration,
    formatKm,
    formatPace,
    formatPaceSeconds,
    formatSpeed,
} from '@roxcoach/bff/core/utils/formatters.utils'
import type {
    ActivityDTO,
    ExerciseComparisonDTO,
    LapDTO,
    StrengthSetDTO,
} from '@roxcoach/bff/modules/training/types'
import type { HrZoneBounds } from '@roxcoach/bff/core/constants/hr-zones.constants'
import type {
    HrHistogram,
    HrSeriesDTO,
    TrackDTO,
} from '@roxcoach/bff/modules/training/types/progress'
import { activityDurationS, speedOf } from '@roxcoach/bff/core/utils/activity-time.utils'
import { Button } from '@/components/ui/button'
import { longDateLabel } from '@/modules/calendar/date-utils'
import { KINDS } from '@/modules/calendar/kinds'
import { cn } from '@/lib/utils'
import { FreeActivityHeartRate } from '@/modules/activity/free-activity-heart-rate'
import { HistogramZones } from '@/modules/activity/hr-zones'
import { toRunSplits } from '@/modules/activity/run-chart-utils'
import { RideRouteSection } from '@/modules/activity/ride-route-section'
import { RunRouteSection } from '@/modules/activity/run-route-section'
import { StrengthExercises } from '@/modules/activity/strength-exercises'
import { StrengthSummary } from '@/modules/activity/strength-summary'
import {
    findRecords,
    formatStrengthNumber,
    recordsAreKnown,
} from '@/modules/activity/strength-utils'
import { compareRunsHref } from '@/modules/compare-runs/constants'
import { PageTitle } from '@/components/ui/page-title'

const NO_COMPARISONS: ExerciseComparisonDTO[] = []

type Props = {
    activity: ActivityDTO
    laps: LapDTO[]
    strengthSets: StrengthSetDTO[]
    strengthComparisons?: ExerciseComparisonDTO[]
    runTypeControl?: ReactNode
    hrSeries?: HrSeriesDTO | null
    hrHistogram?: HrHistogram | null
    hrZoneBounds?: HrZoneBounds[] | null
    track?: TrackDTO | null
}

type Metric = {
    id: string
    label: string
    value: string | null
    detail?: string
}

const DASH = '-'
// A free activity shows its distance only when it moved this far (a walk, not a SkiErg).
const FREE_ACTIVITY_MIN_DISTANCE_M = 100

const paceOf = (speed: number | null, distanceM: number | null, timeS: number | null) =>
    formatPace(speedOf(speed, distanceM, timeS))

// The top speed of a stored track (m/s at index 5 of each point), null without a track.
function trackMaxSpeedMps(track: TrackDTO | null): number | null {
    let max: number | null = null
    for (const point of track?.points ?? []) {
        const speed = point[5]
        if (speed !== null && (max === null || speed > max)) max = speed
    }
    return max
}

function calculateTotalVolumeKgReps(sets: StrengthSetDTO[]): number | null {
    if (sets.length === 0) return null

    let total = 0
    for (const set of sets) {
        if (set.reps === null || set.loadKg === null) return null
        total += set.reps * set.loadKg
    }
    return total
}

export function ActivityView({
    activity,
    laps,
    strengthSets,
    strengthComparisons = NO_COMPARISONS,
    runTypeControl,
    hrSeries = null,
    hrHistogram = null,
    hrZoneBounds = null,
    track = null,
}: Props) {
    const { Icon, tone, label } = KINDS[activity.category]
    const timeS = activityDurationS(activity)
    const isStrengthActivity = activity.category === 'strength'
    const isRun = activity.category === 'run'
    const isFree = activity.category === 'other'
    const isRide = activity.category === 'ride'
    const avgSpeedMps = speedOf(activity.avgSpeedMps, activity.distanceM, timeS)
    const showsDistance = !isFree || (activity.distanceM ?? 0) >= FREE_ACTIVITY_MIN_DISTANCE_M
    const showsLaps = !isRun && !isRide && laps.length > 0 && !(isFree && laps.length === 1)
    const lapsHaveDistance = !isFree || laps.some((lap) => (lap.distanceM ?? 0) > 0)
    const totalVolumeKgReps =
        activity.lyftaTotalVolumeKgReps ?? calculateTotalVolumeKgReps(strengthSets)

    const records = isStrengthActivity
        ? findRecords({ source: activity.source, strengthSets, comparisons: strengthComparisons })
        : []

    const fastestSplit =
        isRun && laps.length > 0
            ? toRunSplits(laps).reduce<ReturnType<typeof toRunSplits>[number] | null>(
                  (best, split) =>
                      best === null || split.paceSPerKm < best.paceSPerKm ? split : best,
                  null
              )
            : null

    const metrics: Metric[] = [
        {
            id: 'time',
            label: isStrengthActivity ? 'Duration' : 'Time',
            value: formatDuration(timeS),
        },
        ...(isStrengthActivity
            ? [
                  {
                      id: 'volume',
                      label: 'Total volume',
                      value:
                          totalVolumeKgReps === null
                              ? null
                              : `${formatStrengthNumber(totalVolumeKgReps)} kg`,
                      detail: ' x reps',
                  },
                  {
                      id: 'body-weight',
                      label: 'Body weight',
                      value:
                          activity.bodyWeightKg === null
                              ? null
                              : `${formatStrengthNumber(activity.bodyWeightKg)} kg`,
                  },
                  {
                      id: 'calories',
                      label: 'Calories',
                      value: activity.calories ? `${Math.round(activity.calories)} kcal` : null,
                  },
              ]
            : [
                  {
                      id: 'distance',
                      label: 'Distance',
                      value: showsDistance ? formatKm(activity.distanceM) : null,
                  },
                  ...(isRide
                      ? [
                            {
                                id: 'avg-speed',
                                label: 'Avg speed',
                                value: formatSpeed(avgSpeedMps),
                            },
                            {
                                id: 'max-speed',
                                label: 'Max speed',
                                value: formatSpeed(trackMaxSpeedMps(track)),
                            },
                            {
                                id: 'elevation-gain',
                                label: 'Elevation gain',
                                value:
                                    activity.elevationGainM === null
                                        ? null
                                        : `${Math.round(activity.elevationGainM)} m`,
                            },
                        ]
                      : [
                            {
                                id: 'pace',
                                label: 'Avg pace',
                                value: isFree ? null : formatPace(avgSpeedMps),
                            },
                        ]),
              ]),
        ...(fastestSplit
            ? [
                  {
                      id: 'fastest-split',
                      label: 'Fastest split',
                      value: formatPaceSeconds(fastestSplit.paceSPerKm),
                  },
              ]
            : []),
        {
            id: 'avg-hr',
            label: 'Avg heart rate',
            value: activity.avgHr ? `${Math.round(activity.avgHr)} bpm` : null,
        },
        {
            id: 'max-hr',
            label: 'Max heart rate',
            value: activity.maxHr ? `${Math.round(activity.maxHr)} bpm` : null,
        },
        ...(isStrengthActivity
            ? []
            : [
                  {
                      id: 'calories',
                      label: 'Calories',
                      value: activity.calories ? `${Math.round(activity.calories)} kcal` : null,
                  },
              ]),
        {
            id: 'effort',
            label: 'Effort',
            value: activity.perceivedEffort ? `${activity.perceivedEffort} / 10` : null,
        },
    ]
    const present = metrics.filter((metric) => metric.value !== null)

    return (
        <>
            <div className="flex items-center justify-between gap-3">
                <Button
                    variant="outline"
                    nativeButton={false}
                    className="h-11! md:h-8! w-fit gap-2 px-4"
                    render={
                        <Link
                            href="/calendar"
                            data-testid="activity-back-to-calendar"
                            aria-label="Back to calendar"
                        />
                    }
                >
                    <IconArrowLeft aria-hidden="true" /> Back
                </Button>
                {isRun && (
                    <Button
                        variant="outline"
                        nativeButton={false}
                        className="h-11! md:h-8! w-fit gap-2 px-4"
                        render={
                            <Link
                                href={compareRunsHref(activity.id, `/activities/${activity.id}`)}
                                data-testid="activity-compare"
                            />
                        }
                    >
                        <IconArrowsLeftRight aria-hidden="true" /> Compare
                    </Button>
                )}
            </div>

            <header data-tone={tone} className="space-y-2">
                <p className="flex items-center gap-2 text-sm">
                    <span className="flex items-center gap-1 rounded-full bg-tone-soft px-2.5 py-1 text-xs font-medium text-tone-deep">
                        <Icon className="size-3.5" /> {label}
                    </span>
                    <span className="text-muted-foreground">
                        {longDateLabel(activity.localDate)}
                    </span>
                </p>
                <PageTitle data-testid="activity-name" className="capitalize">
                    {activity.name}
                </PageTitle>
            </header>

            {isRun && runTypeControl}

            {isStrengthActivity ? (
                <StrengthSummary
                    metrics={present.flatMap((metric) =>
                        metric.value === null ? [] : [{ ...metric, value: metric.value }]
                    )}
                    strengthSets={strengthSets}
                    durationS={timeS}
                    records={records}
                    recordsKnown={recordsAreKnown(activity.source, strengthComparisons)}
                />
            ) : (
                <dl
                    data-testid="activity-metrics"
                    className={cn(
                        'grid grid-cols-2 gap-3 sm:grid-cols-3',
                        present.length === 5 && 'lg:grid-cols-5',
                        present.length === 4 && 'sm:grid-cols-4'
                    )}
                >
                    {present.map((metric) => (
                        <div
                            key={metric.id}
                            className="rounded-[var(--radius-surface-inner)] shadow-soft bg-card p-4 max-sm:last:odd:col-span-2"
                        >
                            <dt className="eyebrow text-muted-foreground">{metric.label}</dt>
                            <dd
                                data-testid={`metric-${metric.id}-value`}
                                className="display mt-1 text-2xl"
                            >
                                {metric.value}
                            </dd>
                        </div>
                    ))}
                </dl>
            )}

            {isRun && (
                <RunRouteSection
                    track={track}
                    laps={laps}
                    avgSpeedMps={avgSpeedMps}
                    avgHr={activity.avgHr}
                />
            )}

            {isRide && (
                <RideRouteSection track={track} avgSpeedMps={avgSpeedMps} avgHr={activity.avgHr} />
            )}

            {(isRun || isRide) && (
                <HistogramZones histogram={hrHistogram} zoneBounds={hrZoneBounds} />
            )}

            {isFree && (
                <FreeActivityHeartRate
                    series={hrSeries}
                    zoneBounds={hrZoneBounds}
                    avgHr={activity.avgHr}
                    maxHr={activity.maxHr}
                />
            )}

            {showsLaps && (
                <section aria-label="Laps" className="space-y-3">
                    <h2 className="display text-3xl">Laps</h2>
                    <div className="overflow-x-auto rounded-[var(--radius-surface-inner)] shadow-soft bg-card">
                        <table data-testid="laps-table" className="w-full text-sm">
                            <thead className="eyebrow text-left text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-2">Lap</th>
                                    {lapsHaveDistance && <th className="px-4 py-2">Segment</th>}
                                    <th className="px-4 py-2">Time</th>
                                    {lapsHaveDistance && <th className="px-4 py-2">Pace</th>}
                                    <th className="px-4 py-2">Heart rate</th>
                                </tr>
                            </thead>
                            <tbody className="font-mono">
                                {laps.map((lap) => {
                                    const lapTimeS = lap.movingTimeS ?? lap.elapsedTimeS

                                    return (
                                        <tr key={lap.lapIndex} className="border-t border-hairline">
                                            <td className="px-4 py-2">{lap.lapIndex}</td>
                                            {lapsHaveDistance && (
                                                <td
                                                    data-testid={`lap-${lap.lapIndex}-${lap.station ? 'station' : 'segment'}`}
                                                    className="px-4 py-2 font-sans"
                                                >
                                                    {lap.station ? (
                                                        <span className="rounded-full bg-signal-soft px-2 py-0.5 text-xs text-signal-deep">
                                                            {HYROX_STATION_LABELS[lap.station]}
                                                        </span>
                                                    ) : (
                                                        (formatKm(lap.distanceM) ?? DASH)
                                                    )}
                                                </td>
                                            )}
                                            <td
                                                data-testid={`lap-${lap.lapIndex}-time`}
                                                className="px-4 py-2"
                                            >
                                                {formatClock(lapTimeS) ?? DASH}
                                            </td>
                                            {lapsHaveDistance && (
                                                <td
                                                    data-testid={`lap-${lap.lapIndex}-pace`}
                                                    className="px-4 py-2"
                                                >
                                                    {(lap.station
                                                        ? null
                                                        : paceOf(
                                                              lap.avgSpeedMps,
                                                              lap.distanceM,
                                                              lapTimeS
                                                          )) ?? DASH}
                                                </td>
                                            )}
                                            <td
                                                data-testid={`lap-${lap.lapIndex}-hr`}
                                                className="px-4 py-2"
                                            >
                                                {lap.avgHr ? `${Math.round(lap.avgHr)} bpm` : DASH}
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}

            {isStrengthActivity ? (
                <StrengthExercises
                    strengthSets={strengthSets}
                    comparisons={strengthComparisons}
                    records={records}
                />
            ) : (
                strengthSets.length > 0 && (
                    <section aria-label="Strength sets" className="space-y-3">
                        <h2 className="display text-3xl">Strength sets</h2>
                        <div className="overflow-x-auto rounded-[var(--radius-surface-inner)] shadow-soft bg-card">
                            <table data-testid="strength-sets-table" className="w-full text-sm">
                                <thead className="eyebrow text-left text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-2">Exercise</th>
                                        <th className="px-4 py-2">Set</th>
                                        <th className="px-4 py-2">Reps</th>
                                        <th className="px-4 py-2">Load</th>
                                    </tr>
                                </thead>
                                <tbody className="font-mono">
                                    {strengthSets.map((set, index) => (
                                        <tr
                                            key={`${set.exerciseIndex}-${set.setIndex}`}
                                            className="border-t border-hairline"
                                        >
                                            <td
                                                data-testid={`strength-set-${index + 1}-exercise`}
                                                className="px-4 py-2 font-sans"
                                            >
                                                {set.exercise}
                                            </td>
                                            <td
                                                data-testid={`strength-set-${index + 1}-index`}
                                                className="px-4 py-2"
                                            >
                                                {set.setIndex}
                                            </td>
                                            <td
                                                data-testid={`strength-set-${index + 1}-reps`}
                                                className="px-4 py-2"
                                            >
                                                {set.reps ?? DASH}
                                            </td>
                                            <td
                                                data-testid={`strength-set-${index + 1}-load`}
                                                className="px-4 py-2"
                                            >
                                                {set.loadKg === null ? DASH : `${set.loadKg} kg`}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                )
            )}
        </>
    )
}
