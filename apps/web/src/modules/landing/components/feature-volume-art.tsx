import { WeeklyDistanceBars } from '@/modules/landing/components/weekly-distance-bars'

export function FeatureVolumeArt() {
    return (
        <div className="mx-auto w-full max-w-90">
            <div
                className="mx-auto h-2.5 w-3/4 rounded-t-md border border-b-0 border-hairline bg-card"
                aria-hidden="true"
            />
            <div
                className="mx-auto h-2.5 w-11/12 rounded-t-md border border-b-0 border-hairline bg-card"
                aria-hidden="true"
            />
            <div className="flex flex-col gap-1 rounded-lg bg-card p-5 shadow-soft">
                <p className="text-xs font-medium">Running distance this week</p>
                <p className="text-xl font-semibold tracking-tight tabular-nums">32.4 km</p>
                <div className="mt-4 h-36">
                    <WeeklyDistanceBars />
                </div>
                <p className="text-[11px] text-muted-foreground">
                    Kilometers per week, last 8 weeks
                </p>
            </div>
        </div>
    )
}
