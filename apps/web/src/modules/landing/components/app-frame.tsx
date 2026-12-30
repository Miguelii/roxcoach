import type { ReactNode } from 'react'
import {
    IconCalendar,
    IconFlag,
    IconLayoutDashboard,
    IconPlugConnected,
    IconSettings,
    IconSparkles,
    IconTarget,
} from '@tabler/icons-react'
import { cn } from '@/lib/utils'
import { ExampleTag } from '@/modules/landing/components/example-tag'

type Section = 'Dashboard' | 'Calendar' | 'Coach'

type Props = { section: Section; title: string; children: ReactNode }

const SIDEBAR_ITEMS = [
    { label: 'Dashboard', icon: IconLayoutDashboard },
    { label: 'Calendar', icon: IconCalendar },
    { label: 'Events', icon: IconFlag },
    { label: 'Goals', icon: IconTarget },
    { label: 'Integrations', icon: IconPlugConnected },
    { label: 'Coach', icon: IconSparkles },
]

export function AppFrame({ section, title, children }: Props) {
    return (
        <div className="grid h-full md:grid-cols-[180px_minmax(0,1fr)]">
            <div className="hidden flex-col border-r border-hairline px-3 py-5 md:flex">
                <span className="px-2 text-sm font-extrabold tracking-tight">ROXCOACH</span>
                <ul className="mt-7 flex flex-col gap-1">
                    {SIDEBAR_ITEMS.map(({ label, icon: ItemIcon }) => (
                        <li
                            key={label}
                            className={cn(
                                'flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium',
                                label === section ? 'bg-sunken' : 'text-muted-foreground'
                            )}
                        >
                            <ItemIcon className="size-4" stroke={1.5} aria-hidden="true" />
                            {label}
                        </li>
                    ))}
                </ul>
                <span className="mt-auto flex items-center gap-2 px-2 text-xs font-medium text-muted-foreground">
                    <IconSettings className="size-4" stroke={1.5} aria-hidden="true" />
                    Settings
                </span>
            </div>
            <div className="flex min-w-0 flex-col gap-5 p-4 md:p-8">
                <div className="flex items-center justify-between gap-3">
                    <p className="text-lg font-semibold tracking-tight md:text-xl">{title}</p>
                    <ExampleTag />
                </div>
                {children}
            </div>
        </div>
    )
}
