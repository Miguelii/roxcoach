import Link from 'next/link'
import { HR_ZONES, type HrZoneBounds } from '@/_bff/core/constants/hr-zones.constants'
import { formatClock } from '@/_bff/core/utils/formatters.utils'
import type { HrHistogram } from '@/_bff/modules/training/types/progress'
import { ZONE_STYLES } from '@/lib/constants'
import { timeInZonesFromHistogram, type ZoneTime } from '@/modules/activity/hr-utils'

// Null when the profile lacks the heart rates the zones need.
type Props = { zoneTimes: ZoneTime[] | null }

type HistogramZonesProps = {
    histogram: HrHistogram | null
    zoneBounds: HrZoneBounds[] | null
}

const PERCENT = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 0 })

export function HrZones({ zoneTimes }: Props) {
    return (
        <section data-testid="hr-zones" aria-label="Time in zones" className="space-y-3">
            <h2 className="display text-3xl">Time in zones</h2>
            <div className="rounded-[var(--radius-surface-inner)] shadow-soft bg-card p-4 sm:p-5">
                {zoneTimes === null ? (
                    <p data-testid="hr-zones-empty" className="text-sm text-muted-foreground">
                        Add your max and resting heart rate in{' '}
                        <Link
                            href="/settings"
                            data-testid="hr-zones-settings-link"
                            className="underline"
                        >
                            Settings
                        </Link>{' '}
                        to see zones.
                    </p>
                ) : (
                    <ul className="space-y-3">
                        {zoneTimes.toReversed().map(({ zone, timeS, share }) => {
                            const meta = HR_ZONES.find((item) => item.zone === zone)
                            return (
                                <li
                                    key={zone}
                                    className="grid grid-cols-[7.5rem_1fr_auto_3rem] items-center gap-3 text-sm"
                                >
                                    <span data-testid={`hr-zone-${zone}-label`}>
                                        <span className="font-medium">{meta?.label}</span>{' '}
                                        <span className="text-muted-foreground">{meta?.name}</span>
                                    </span>
                                    <span className="h-2 overflow-hidden rounded-full bg-muted">
                                        <span
                                            data-testid={`hr-zone-${zone}-bar`}
                                            className="block h-full rounded-full"
                                            style={{
                                                width: `${share * 100}%`,
                                                backgroundColor: ZONE_STYLES[zone].color,
                                            }}
                                        />
                                    </span>
                                    <span
                                        data-testid={`hr-zone-${zone}-time`}
                                        className="font-mono tabular-nums"
                                    >
                                        {formatClock(timeS)}
                                    </span>
                                    <span
                                        data-testid={`hr-zone-${zone}-share`}
                                        className="text-right font-mono tabular-nums text-muted-foreground"
                                    >
                                        {PERCENT.format(share)}
                                    </span>
                                </li>
                            )
                        })}
                    </ul>
                )}
            </div>
        </section>
    )
}

// A run's time in zones, from the moving time of its histogram. Nothing without heart rate.
export function HistogramZones({ histogram, zoneBounds }: HistogramZonesProps) {
    if (histogram === null || histogram.bins.length === 0) return null
    return <HrZones zoneTimes={zoneBounds && timeInZonesFromHistogram(histogram, zoneBounds)} />
}
