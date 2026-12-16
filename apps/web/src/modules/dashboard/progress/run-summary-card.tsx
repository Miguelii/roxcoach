import Link from 'next/link'
import { ROLLING_WEEKS } from '@roxcoach/bff/core/constants/progress.constants'
import { formatPaceSeconds } from '@roxcoach/bff/core/utils/formatters.utils'
import type { RunProgressDTO } from '@roxcoach/bff/modules/training/types/progress'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ChangeBadge } from '@/modules/dashboard/progress/change-badge'
import { dateRangeLabel } from '@/modules/dashboard/progress/progress-utils'
import { summaryPace, type SummaryPace } from '@/modules/dashboard/progress/run-summary-utils'
import { formatValue, volumeChange } from '@/modules/dashboard/progress/volume-trend-utils'
import { DirectionIcon } from '@/modules/dashboard/progress/zone-effort-summary'
import {
    coverageText,
    effortChange,
    MINIMUM_TEXT,
    NOT_ENOUGH_TEXT,
} from '@/modules/dashboard/progress/zone-effort-utils'

type Props = {
    data: RunProgressDTO
    onOpenRun: () => void
}

type ShellProps = {
    testId: string
    busy?: boolean
    children: React.ReactNode
}

type RowProps = {
    label: string
    labelTestId?: string
    children: React.ReactNode
}

type PaceRowProps = {
    pace: SummaryPace
}

const TITLE = `Running, last ${ROLLING_WEEKS} weeks`
const VOLUME_LABEL = 'Volume'
const CONSISTENCY_LABEL = 'Consistency'
const PACE_LABEL = 'Pace at the same effort'
const VALUE = 'display text-2xl whitespace-nowrap tabular-nums @min-[26rem]:text-xl @2xl:text-2xl'
const FOOTER =
    'flex flex-col gap-4 @min-[26rem]:flex-row @min-[26rem]:items-center @min-[26rem]:justify-between'
const DETAIL = 'flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground'

const MISSING_PACE_TEXT = {
    'no-runs': 'No recorded runs in these weeks.',
    'no-heart-rate-data': 'None of these runs has heart rate data.',
    'not-enough': `${NOT_ENOUGH_TEXT}. ${MINIMUM_TEXT}`,
}

export function RunSummaryCard({ data, onOpenRun }: Props) {
    if (!data.hasSessions)
        return (
            <Shell testId="run-summary">
                <p data-testid="run-summary-empty" className="text-sm text-muted-foreground">
                    Upload a run to see your running progress.
                </p>
            </Shell>
        )

    const { recent, previous, historyStartsOn } = data.volume
    const { delta, text } = volumeChange(data.volume, 'distance', 'run')
    const pace = summaryPace(data)
    const coverage =
        pace.kind === 'compared' || pace.kind === 'not-enough' ? coverageText(data.volume) : null

    return (
        <Shell testId="run-summary">
            <h2
                data-testid="run-summary-heading"
                className="eyebrow flex w-fit text-muted-foreground"
            >
                <span>
                    {TITLE} ·{' '}
                    <span data-testid="run-summary-period">
                        {dateRangeLabel(recent.from, recent.to)}
                    </span>
                </span>
            </h2>
            <dl className="space-y-4 @min-[26rem]:space-y-3">
                <Row label={VOLUME_LABEL}>
                    <dd data-testid="run-summary-volume" className={VALUE}>
                        {formatValue('distance', recent.distanceKm)}
                    </dd>
                    <dd className={DETAIL}>
                        {delta === null ? null : (
                            <span className="text-foreground">
                                <ChangeBadge
                                    delta={delta}
                                    format={(absolute) => formatValue('distance', absolute)}
                                    testId="run-summary-volume-delta"
                                />
                            </span>
                        )}
                        <span data-testid="run-summary-volume-change">{text}</span>
                    </dd>
                </Row>
                <Row label={CONSISTENCY_LABEL}>
                    <dd data-testid="run-summary-consistency" className={VALUE}>
                        {recent.activeWeeks} of {ROLLING_WEEKS} weeks
                    </dd>
                    {historyStartsOn === null ? (
                        <dd data-testid="run-summary-consistency-before" className={DETAIL}>
                            {previous.activeWeeks} of {ROLLING_WEEKS} before
                        </dd>
                    ) : null}
                </Row>
                <PaceRow pace={pace} />
            </dl>
            <div className={FOOTER}>
                {coverage === null ? null : (
                    <p data-testid="run-summary-coverage" className="text-sm text-muted-foreground">
                        {coverage}
                    </p>
                )}
                <Button
                    variant="outline"
                    data-testid="run-summary-open"
                    onClick={onOpenRun}
                    className="h-11 w-full @min-[26rem]:w-auto md:h-11"
                >
                    See your running
                </Button>
            </div>
        </Shell>
    )
}

export function RunSummaryCardLoading() {
    return (
        <Shell testId="run-summary-loading" busy>
            <h2 className="eyebrow flex w-fit text-muted-foreground">{TITLE}</h2>
            <dl className="space-y-4 @min-[26rem]:space-y-3">
                {[VOLUME_LABEL, CONSISTENCY_LABEL, PACE_LABEL].map((label) => (
                    <Row key={label} label={label}>
                        <dd>
                            <Skeleton className="h-8 w-28" />
                        </dd>
                        <dd>
                            <Skeleton className="h-4 w-56 max-w-full" />
                        </dd>
                    </Row>
                ))}
            </dl>
            <div className={FOOTER}>
                <Skeleton className="h-4 w-64 max-w-full" />
                <Skeleton className="h-11 w-full @min-[26rem]:w-32" />
            </div>
        </Shell>
    )
}

function Shell({ testId, busy = false, children }: ShellProps) {
    return (
        <section
            data-testid={testId}
            aria-label="Running progress"
            aria-busy={busy}
            className="@container space-y-4 rounded-[var(--radius-surface-inner)] bg-card p-4 shadow-soft"
        >
            {children}
        </section>
    )
}

function Row({ label, labelTestId, children }: RowProps) {
    return (
        <div className="grid grid-cols-1 gap-x-3 gap-y-1 @min-[26rem]:grid-cols-[5rem_7.25rem_minmax(0,1fr)] @min-[26rem]:items-baseline @2xl:grid-cols-[11rem_9rem_minmax(0,1fr)]">
            <dt data-testid={labelTestId} className="text-sm">
                {label}
            </dt>
            {children}
        </div>
    )
}

function PaceRow({ pace }: PaceRowProps) {
    if (pace.kind !== 'compared')
        return (
            <Row label={PACE_LABEL} labelTestId="run-summary-pace-label">
                <dd
                    data-testid="run-summary-pace-missing"
                    className="text-sm text-muted-foreground @min-[26rem]:col-span-2"
                >
                    {pace.kind === 'no-heart-rates' ? (
                        <>
                            Add your max and resting heart rate in{' '}
                            <Link
                                href="/settings"
                                data-testid="run-summary-settings"
                                className="underline"
                            >
                                Settings
                            </Link>{' '}
                            to compare your pace at the same effort.
                        </>
                    ) : (
                        MISSING_PACE_TEXT[pace.kind]
                    )}
                </dd>
            </Row>
        )

    const { effort, isMostRunZone } = pace
    const { direction, text } = effortChange(effort)

    return (
        <Row label={`Pace in Z${effort.zone}`} labelTestId="run-summary-pace-label">
            <dd data-testid="run-summary-pace" className={VALUE}>
                {formatPaceSeconds(effort.recent.paceSecPerKm)}
            </dd>
            <dd data-testid="run-summary-pace-change" className={DETAIL}>
                <span className="inline-flex items-center gap-1 font-medium text-foreground tabular-nums">
                    <DirectionIcon direction={direction} />
                    {text}
                </span>
                <span data-testid="run-summary-pace-reason">
                    in your most run zone{isMostRunZone ? '' : ' with enough data'}
                </span>
            </dd>
        </Row>
    )
}
