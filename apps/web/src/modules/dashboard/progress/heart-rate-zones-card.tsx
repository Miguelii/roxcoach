import { ChevronDownIcon } from 'lucide-react'
import Link from 'next/link'
import type { HrZoneBounds, ZoneNumber } from '@roxcoach/bff/core/constants/hr-zones.constants'
import { HR_ZONES } from '@roxcoach/bff/core/constants/hr-zones.constants'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { zoneRangeText } from '@/modules/dashboard/progress/zone-effort-utils'

type Props = {
    zoneBounds: HrZoneBounds[] | null
}

type ZoneTileProps = {
    zone: ZoneNumber
    label: string
    name: string
    bounds: HrZoneBounds
}

type IntensityMeterProps = {
    level: ZoneNumber
}

const SECTION =
    '@container space-y-4 rounded-[var(--radius-surface)] bg-card p-4 shadow-soft md:p-5'
const ZONE_GRID = 'grid gap-2 @3xl:grid-cols-5'
const TILE_SIZE = 'min-h-17 rounded-[var(--radius-surface-inner)] @3xl:min-h-40'
const TILE_ENTRANCE_STAGGER_MS = 40

const ZONE_TONES: Record<ZoneNumber, string> = {
    1: 'slate',
    2: 'blue',
    3: 'green',
    4: 'amber',
    5: 'red',
}

const METHOD_TEXT =
    'Karvonen uses heart rate reserve, calculated as max HR minus resting HR. The Z2, Z3, Z4 and Z5 floors are resting HR plus 60%, 70%, 80% and 90% of that reserve, respectively, rounded to the nearest bpm. Z1 includes everything below the Z2 floor, and Z5 has no upper limit.'

function boundsFor(zone: ZoneNumber, bounds: HrZoneBounds[]) {
    const result = bounds.find((item) => item.zone === zone)
    if (result === undefined) throw new Error(`Missing bounds for heart rate zone ${zone}`)
    return result
}

function IntensityMeter({ level }: IntensityMeterProps) {
    return (
        <div aria-hidden className="flex gap-1">
            {HR_ZONES.map(({ zone }) => (
                <span
                    key={zone}
                    className={cn(
                        'h-1.5 flex-1 rounded-full',
                        zone <= level ? 'bg-foreground' : 'bg-foreground/10'
                    )}
                />
            ))}
        </div>
    )
}

function ZoneTile({ zone, label, name, bounds }: ZoneTileProps) {
    return (
        <li
            data-testid={`heart-rate-zone-${zone}`}
            style={{ animationDelay: `${(zone - 1) * TILE_ENTRANCE_STAGGER_MS}ms` }}
            className={cn(
                'flex animate-in items-center gap-3 border border-hairline bg-card p-3 duration-300 ease-out-strong fill-mode-backwards fade-in slide-in-from-bottom-2 @3xl:flex-col @3xl:items-stretch',
                TILE_SIZE
            )}
        >
            <span
                data-tone={ZONE_TONES[zone]}
                className="display flex size-10 shrink-0 items-center justify-center rounded-lg bg-tone text-base text-tone-ink"
            >
                {label}
            </span>
            <p
                data-testid={`heart-rate-zone-${zone}-name`}
                className="min-w-0 flex-1 text-sm font-medium @3xl:mt-auto @3xl:flex-none"
            >
                {name}
            </p>
            <div className="w-28 shrink-0 space-y-2 @3xl:w-auto">
                <p
                    data-testid={`heart-rate-zone-${zone}-range`}
                    className="display text-right text-xl whitespace-nowrap tabular-nums @3xl:text-left @3xl:text-2xl"
                >
                    {zoneRangeText(bounds)}{' '}
                    <span className="text-xs font-medium tracking-normal text-muted-foreground">
                        bpm
                    </span>
                </p>
                <IntensityMeter level={zone} />
            </div>
        </li>
    )
}

function CalculationMethod() {
    return (
        <details className="group faq-accordion -mb-2 border-t border-hairline pt-1">
            <summary
                data-testid="heart-rate-zones-method-toggle"
                className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-md text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden"
            >
                How your zones are calculated
                <ChevronDownIcon
                    aria-hidden
                    className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
                />
            </summary>
            <p
                data-testid="heart-rate-zones-method"
                className="max-w-[75ch] text-sm text-muted-foreground"
            >
                {METHOD_TEXT}
            </p>
        </details>
    )
}

export function HeartRateZonesCard({ zoneBounds }: Props) {
    return (
        <section data-testid="heart-rate-zones" aria-label="Heart rate zones" className={SECTION}>
            <h2 className="display text-xl">Heart rate zones</h2>
            {zoneBounds === null ? (
                <p
                    data-testid="heart-rate-zones-empty-settings"
                    className="text-sm text-muted-foreground"
                >
                    Add your max and resting heart rate in{' '}
                    <Link
                        href="/settings"
                        data-testid="heart-rate-zones-settings"
                        className="underline"
                    >
                        Settings
                    </Link>{' '}
                    to see your personal heart rate zones.
                </p>
            ) : (
                <ol className={ZONE_GRID}>
                    {HR_ZONES.map(({ zone, label, name }) => (
                        <ZoneTile
                            key={zone}
                            zone={zone}
                            label={label}
                            name={name}
                            bounds={boundsFor(zone, zoneBounds)}
                        />
                    ))}
                </ol>
            )}
            <CalculationMethod />
        </section>
    )
}

export function HeartRateZonesCardLoading() {
    return (
        <section
            data-testid="heart-rate-zones-loading"
            aria-label="Heart rate zones"
            aria-busy
            className={SECTION}
        >
            <h2 className="display text-xl">Heart rate zones</h2>
            <ol aria-hidden className={ZONE_GRID}>
                {HR_ZONES.map(({ zone }) => (
                    <li key={zone}>
                        <Skeleton className={cn('w-full', TILE_SIZE)} />
                    </li>
                ))}
            </ol>
            <CalculationMethod />
        </section>
    )
}
