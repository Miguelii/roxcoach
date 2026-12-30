import { cn } from '@/lib/utils'

type Entry = { time: string; label: string; className: string }

const MORNING: Entry[] = [
    { time: 'Monday', label: 'Easy run', className: 'border-blue bg-blue-soft text-blue-deep' },
    { time: 'Tuesday', label: 'Upper body', className: 'border-plum bg-plum-soft text-plum-deep' },
    { time: 'Thursday', label: 'Tempo run', className: 'border-blue bg-blue-soft text-blue-deep' },
]

const WEEKEND: Entry[] = [
    { time: 'Friday', label: 'Legs', className: 'border-plum bg-plum-soft text-plum-deep' },
    {
        time: 'Saturday',
        label: 'Long ride',
        className: 'border-green bg-green-soft text-green-deep',
    },
    {
        time: 'Sunday',
        label: 'Autumn 10K',
        className: 'border-amber bg-amber-soft text-amber-deep',
    },
]

const CARDS = [
    { id: 'week', entries: MORNING, className: 'z-10 -rotate-5' },
    { id: 'weekend', entries: WEEKEND, className: '-ml-4 rotate-5 pl-6' },
]

export function FeatureScheduleArt() {
    return (
        <div className="flex items-center justify-center py-3">
            {CARDS.map((card) => (
                <ul
                    key={card.id}
                    className={cn(
                        'flex w-1/2 max-w-44 flex-col gap-1 rounded-xl bg-card p-1.5 shadow-lift',
                        card.className
                    )}
                >
                    {card.entries.map((entry) => (
                        <li
                            key={entry.time}
                            className={cn(
                                'flex min-h-16 flex-col gap-0.5 rounded-md border-l-2 px-2 py-2 text-[11px] sm:text-xs',
                                entry.className
                            )}
                        >
                            <span>{entry.time}</span>
                            <span className="font-semibold">{entry.label}</span>
                        </li>
                    ))}
                </ul>
            ))}
        </div>
    )
}
