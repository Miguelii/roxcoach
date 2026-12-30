import {
    IconBarbell,
    IconBike,
    IconFlag,
    IconMedal,
    IconRun,
    IconStopwatch,
    IconSwimming,
} from '@tabler/icons-react'
import { HatchedRow } from '@/modules/landing/components/hatched-row'
import { SectionHeading } from '@/modules/landing/components/section-heading'

const RACE_TYPES = [
    { label: 'Running', icon: IconRun },
    { label: 'Triathlon', icon: IconSwimming },
    { label: 'Duathlon', icon: IconBike },
    { label: 'Hyrox', icon: IconBarbell },
    { label: 'Ironman', icon: IconMedal },
    { label: 'Other races', icon: IconStopwatch },
]

export function RaceTypes() {
    return (
        <section>
            <SectionHeading
                icon={IconFlag}
                badge="Races"
                title="Train for the race you chose"
                description="Give every race its own target time and keep your training pointed at it."
            />
            <HatchedRow>
                <ul className="grid grid-cols-2 gap-px bg-hairline md:grid-cols-3">
                    {RACE_TYPES.map(({ label, icon: RaceIcon }) => (
                        <li
                            key={label}
                            className="flex h-24 items-center justify-center gap-2.5 bg-paper px-2 sm:h-40 sm:gap-3"
                        >
                            <RaceIcon
                                className="size-6 text-muted-foreground sm:size-8"
                                stroke={1.25}
                                aria-hidden="true"
                            />
                            <span className="text-sm font-medium sm:text-2xl">{label}</span>
                        </li>
                    ))}
                </ul>
            </HatchedRow>
        </section>
    )
}
