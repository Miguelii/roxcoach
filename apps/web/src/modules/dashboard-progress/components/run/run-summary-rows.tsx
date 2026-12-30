import Link from 'next/link'
import { ROLLING_WEEKS } from '@roxcoach/bff/core/constants/progress.constants'
import { formatPaceSeconds } from '@roxcoach/bff/core/utils/formatters.utils'
import { Skeleton } from '@/components/ui/skeleton'
import { ChangeBadge } from '@/modules/dashboard-progress/components/shared/change-badge'
import {
    summaryPace,
    type RunSummaryData,
    type SummaryPace,
} from '@/modules/dashboard-progress/utils/run-summary.utils'
import { formatValue, volumeChange } from '@/modules/dashboard-progress/utils/volume-trend.utils'
import { DirectionIcon } from '@/modules/dashboard-progress/components/run/zone-effort-summary'
import {
    effortChange,
    MINIMUM_TEXT,
    NOT_ENOUGH_TEXT,
} from '@/modules/dashboard-progress/utils/zone-effort.utils'

type RowProps = {
    label: string
    labelTestId?: string
    children: React.ReactNode
}

type PaceRowProps = {
    pace: SummaryPace
}

const VOLUME_LABEL = 'Volume'
const CONSISTENCY_LABEL = 'Consistency'
const PACE_LABEL = 'Pace at the same effort'
const VALUE = 'display text-2xl whitespace-nowrap tabular-nums @min-[26rem]:text-xl @2xl:text-2xl'
const DETAIL = 'flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground'

const MISSING_PACE_TEXT = {
    'no-runs': 'No recorded runs in these weeks.',
    'no-heart-rate-data': 'None of these runs has heart rate data.',
    'not-enough': `${NOT_ENOUGH_TEXT}. ${MINIMUM_TEXT}`,
}

export function RunSummaryRows({ volume, zoneComparison, runTypes }: RunSummaryData) {
    const { recent, previous, historyStartsOn } = volume
    const { delta, text } = volumeChange(volume, 'distance', 'run')
    const pace = summaryPace({ volume, zoneComparison, runTypes })

    return (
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
    )
}

export function RunSummaryRowsLoading() {
    return (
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
    if (pace.kind !== 'compared' && pace.kind !== 'compared-run-type')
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

    if (pace.kind === 'compared-run-type') {
        const { runType, recent } = pace.effort
        const { direction, text } = effortChange(pace.effort)
        return (
            <Row label={`Pace, ${runType} runs`} labelTestId="run-summary-pace-label">
                <dd data-testid="run-summary-pace" className={VALUE}>
                    {formatPaceSeconds(recent.paceSecPerKm)}
                </dd>
                <dd data-testid="run-summary-pace-change" className={DETAIL}>
                    <span className="inline-flex items-center gap-1 font-medium text-foreground tabular-nums">
                        <DirectionIcon direction={direction} />
                        {text}
                    </span>
                    <span data-testid="run-summary-pace-reason">
                        by run type: not enough heart rate data to compare the same effort
                    </span>
                </dd>
            </Row>
        )
    }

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
