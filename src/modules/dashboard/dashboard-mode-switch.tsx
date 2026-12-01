import { IconBarbell, IconRun } from '@tabler/icons-react'
import { DASHBOARD_MODES, type DashboardMode } from '@/_bff/core/constants/athlete.constants'
import { IronmanMark } from '@/components/ironman-mark'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

type Props = {
    mode: DashboardMode
    onChange: (mode: DashboardMode) => void
    // Prefix of the test ids: `<prefix>-<mode>`.
    testIdPrefix: string
    // Smaller, for the sidebar.
    compact?: boolean
}

const MODE_LABELS: Record<DashboardMode, string> = {
    run: 'Running',
    strength: 'Strength',
    ironman: 'Ironman',
}
const MODE_ICONS = { run: IconRun, strength: IconBarbell, ironman: IronmanMark }

// Tabs report any string; only accept a mode this control offers.
const asMode = (value: string) => DASHBOARD_MODES.find((mode) => mode === value)

// The dashboard mode choice as a segmented control, used in the sidebar and in Settings.
export function DashboardModeSwitch({ mode, onChange, testIdPrefix, compact = false }: Props) {
    return (
        <Tabs
            value={mode}
            onValueChange={(value) => {
                const next = asMode(value)
                if (next !== undefined) onChange(next)
            }}
            className="w-full"
        >
            <TabsList
                aria-label="Dashboard mode"
                data-testid={`${testIdPrefix}-list`}
                className="grid h-auto w-full grid-cols-3"
            >
                {DASHBOARD_MODES.map((value) => {
                    const Icon = MODE_ICONS[value]
                    return (
                        <TabsTrigger
                            key={value}
                            value={value}
                            data-testid={`${testIdPrefix}-${value}`}
                            className={cn(
                                compact
                                    ? 'h-auto flex-col gap-0.5 px-1 py-1.5 text-[11px]'
                                    : 'h-11 gap-1.5 sm:h-9'
                            )}
                        >
                            <Icon
                                className="size-4"
                                aria-hidden="true"
                                data-testid={`${testIdPrefix}-${value}-icon`}
                            />
                            {MODE_LABELS[value]}
                        </TabsTrigger>
                    )
                })}
            </TabsList>
        </Tabs>
    )
}
