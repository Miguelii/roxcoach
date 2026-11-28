import type { HrZoneBounds } from '@/_bff/core/constants/hr-zones.constants'
import type { HrSeriesDTO } from '@/_bff/modules/training/types/progress'
import { HrTimeChart } from '@/modules/activity/hr-time-chart'
import { timeInZones } from '@/modules/activity/hr-utils'
import { HrZones } from '@/modules/activity/hr-zones'

type Props = {
    series: HrSeriesDTO | null
    zoneBounds: HrZoneBounds[] | null
    avgHr: number | null
    maxHr: number | null
}

// The heart rate curve and the time in zones of a free activity. Nothing without a usable series.
export function FreeActivityHeartRate({ series, zoneBounds, avgHr, maxHr }: Props) {
    if (series === null || series.points.length < 2) return null

    const bpms = series.points.map(([, bpm]) => bpm)
    const avgBpm = avgHr ?? bpms.reduce((sum, bpm) => sum + bpm, 0) / bpms.length
    const peakBpm = maxHr ?? Math.max(...bpms)

    return (
        <>
            <section data-testid="hr-section" aria-label="Heart rate" className="space-y-3">
                <div className="flex items-baseline justify-between gap-3">
                    <h2 className="display text-3xl">Heart rate</h2>
                    <p className="text-xs text-muted-foreground">Every {series.stepS} s</p>
                </div>
                <div className="rounded-[var(--radius-surface-inner)] shadow-soft bg-card p-3 sm:p-5">
                    <HrTimeChart
                        series={series}
                        zoneBounds={zoneBounds}
                        avgBpm={avgBpm}
                        peakBpm={peakBpm}
                    />
                </div>
            </section>
            <HrZones zoneTimes={zoneBounds && timeInZones(series, zoneBounds)} />
        </>
    )
}
