import { cn } from '@/lib/utils'

const SOURCES = [
    { label: 'Your watch', className: 'top-[14%] left-[24%]' },
    { label: 'Gym app', className: 'top-[14%] left-[76%]' },
    { label: 'Files', className: 'top-[86%] left-[24%]' },
    { label: 'By hand', className: 'top-[86%] left-[76%]' },
]

const RINGS = ['size-[44%]', 'size-[72%]', 'size-full']

export function FeatureSourcesArt() {
    return (
        <div className="relative mx-auto aspect-square w-full max-w-75">
            <div className="absolute inset-0 mask-y-from-70% mask-y-to-100%" aria-hidden="true">
                {RINGS.map((ring) => (
                    <span
                        key={ring}
                        className={cn(
                            'absolute top-1/2 left-1/2 -translate-1/2 rounded-full border border-hairline',
                            ring
                        )}
                    />
                ))}
            </div>
            <span
                className="absolute top-1/2 left-1/2 flex size-18 -translate-1/2 items-center justify-center rounded-full bg-ink text-3xl font-bold text-paper shadow-lift"
                aria-hidden="true"
            >
                R
            </span>
            <ul>
                {SOURCES.map((source) => (
                    <li
                        key={source.label}
                        className={cn(
                            'absolute -translate-1/2 rounded-full bg-card px-3 py-1.5 text-xs font-semibold whitespace-nowrap shadow-lift',
                            source.className
                        )}
                    >
                        {source.label}
                    </li>
                ))}
            </ul>
        </div>
    )
}
