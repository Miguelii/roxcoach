'use client'

import Link from 'next/link'
import { useState } from 'react'
import { IconArrowLeft } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { DetailDrawer } from '@/components/ui/detail-drawer'
import { PageTitle } from '@/components/ui/page-title'
import { Skeleton } from '@/components/ui/skeleton'
import { CompareCharts } from '@/modules/compare-runs/compare-charts'
import { checkRuns } from '@/modules/compare-runs/compare-checks'
import { compareMetrics } from '@/modules/compare-runs/compare-metrics'
import { CompareNotice } from '@/modules/compare-runs/compare-notice'
import { compareSplits } from '@/modules/compare-runs/compare-splits'
import { CompareSplitsTable } from '@/modules/compare-runs/compare-splits-table'
import { CompareTiles } from '@/modules/compare-runs/compare-tiles'
import { RUN_PLACES } from '@/modules/compare-runs/constants'
import { RunList } from '@/modules/compare-runs/run-list'
import { compareCaption, dateLabels, nameLabels } from '@/modules/compare-runs/run-labels'
import { RunSlotCard, type RunSlot } from '@/modules/compare-runs/run-slot-card'
import { paceSPerKmOf, positiveOrNull } from '@/modules/compare-runs/run-values'
import { useCompareRuns } from '@/modules/compare-runs/use-compare-runs'

type Place = 'first' | 'second'

type ComparedRuns = NonNullable<ReturnType<typeof useCompareRuns>['runs']>

type ComparisonProps = { runs: ComparedRuns }

const PLACES: Place[] = ['first', 'second']

const otherPlace = (place: Place): Place => (place === 'first' ? 'second' : 'first')

const distanceOf = (slot: RunSlot) =>
    slot.status === 'ready' ? positiveOrNull(slot.activity.distanceM) : null

const chartedRunOf = ({ activity, track }: ComparedRuns[Place]) => ({
    track,
    avgPaceSPerKm: paceSPerKmOf(activity),
    avgHr: positiveOrNull(activity.avgHr),
})

export function CompareRuns() {
    const [drawerOpen, setDrawerOpen] = useState(false)
    const [changedPlace, setChangedPlace] = useState<Place>('first')
    const { ids, slots, runs, options, choose } = useCompareRuns({ changing: drawerOpen })

    const emptyPlace = PLACES.find((place) => slots[place].status === 'empty') ?? null
    const someRunFailed = PLACES.some((place) => slots[place].status === 'failed')

    const listFor = (place: Place, onSelect: (id: string) => void) => {
        if (options.failed) return null
        const other = slots[otherPlace(place)]
        return (
            <RunList
                key={place}
                runs={other.status === 'loading' ? null : options.runs}
                referenceDistanceM={distanceOf(other)}
                excludedId={ids[otherPlace(place)]}
                onSelect={onSelect}
            />
        )
    }

    return (
        <>
            <Button
                variant="outline"
                nativeButton={false}
                className="h-11! md:h-8! w-fit gap-2 px-4"
                render={
                    <Link
                        href={
                            ids.first === null || slots.first.status === 'empty'
                                ? '/calendar'
                                : `/activities/${ids.first}`
                        }
                        data-testid="compare-back"
                    />
                }
            >
                <IconArrowLeft aria-hidden="true" /> Back
            </Button>
            <PageTitle>Compare runs</PageTitle>
            <div className="grid grid-cols-2 gap-3">
                {PLACES.map((place) => (
                    <RunSlotCard
                        key={place}
                        run={place}
                        slot={slots[place]}
                        onChange={() => {
                            setChangedPlace(place)
                            setDrawerOpen(true)
                        }}
                    />
                ))}
            </div>

            {emptyPlace !== null && (
                <section aria-label="Choose a run" className="space-y-3">
                    <h2 className="display text-3xl">Choose a run</h2>
                    {listFor(emptyPlace, (id) => choose(emptyPlace, id))}
                </section>
            )}
            {emptyPlace === null && runs !== null && <Comparison runs={runs} />}
            {emptyPlace === null && runs === null && !someRunFailed && <ComparisonLoading />}

            <DetailDrawer
                open={drawerOpen}
                onOpenChange={setDrawerOpen}
                title={`Change the ${RUN_PLACES[changedPlace].toLowerCase()}`}
                description="Choose the run to compare."
                testId="compare-change"
            >
                {listFor(changedPlace, (id) => {
                    choose(changedPlace, id)
                    setDrawerOpen(false)
                })}
            </DetailDrawer>
        </>
    )
}

function Comparison({ runs: { first, second } }: ComparisonProps) {
    const dates = dateLabels(first.activity, second.activity)
    const names = nameLabels(first.activity, second.activity)

    return (
        <>
            <CompareNotice checks={checkRuns(first.activity, second.activity)} />
            <div className="space-y-3">
                <p data-testid="compare-caption" className="text-sm text-muted-foreground">
                    {compareCaption(first.activity, second.activity)}
                </p>
                <CompareTiles metrics={compareMetrics(first.activity, second.activity)} />
            </div>
            <CompareCharts
                first={chartedRunOf(first)}
                second={chartedRunOf(second)}
                dates={dates}
                names={names}
            />
            <CompareSplitsTable
                splits={compareSplits(first.laps, second.laps, names)}
                dates={dates}
            />
        </>
    )
}

function ComparisonLoading() {
    return (
        <>
            <CompareNotice checks={null} />
            <CompareTiles metrics={null} />
            <div className="grid gap-8 lg:grid-cols-2 lg:gap-6">
                <Skeleton className="h-72 rounded-[var(--radius-surface-inner)]" />
                <Skeleton className="h-72 rounded-[var(--radius-surface-inner)]" />
            </div>
            <CompareSplitsTable splits={null} dates={null} />
        </>
    )
}

export function CompareRunsLoading() {
    return (
        <>
            <Skeleton className="h-8 w-24 rounded-full" />
            <PageTitle>Compare runs</PageTitle>
            <div className="grid grid-cols-2 gap-3">
                <Skeleton className="h-36 rounded-[var(--radius-surface-inner)]" />
                <Skeleton className="h-36 rounded-[var(--radius-surface-inner)]" />
            </div>
            <Skeleton className="h-64 rounded-[var(--radius-surface-inner)]" />
        </>
    )
}
