'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { DetailDrawer } from '@/components/ui/detail-drawer'
import { Skeleton } from '@/components/ui/skeleton'
import type { CompareCheck } from '@/modules/compare-runs/compare-checks'
import {
    MAX_CLIMB_DIFFERENCE_M_PER_KM,
    MAX_DISTANCE_DIFFERENCE_PERCENT,
} from '@/modules/compare-runs/constants'

type Props = { checks: CompareCheck[] | null }

const CHECK_RULES = [
    {
        name: 'Distance',
        rule: `You get a warning when one run is over ${MAX_DISTANCE_DIFFERENCE_PERCENT}% longer than the other.`,
    },
    {
        name: 'Climb',
        rule: `You get a warning when the elevation gain differs by over ${MAX_CLIMB_DIFFERENCE_M_PER_KM} m per km.`,
    },
    {
        name: 'Run type',
        rule: 'You get a warning when both runs have a type (long, fast or chill) and the types differ.',
    },
    {
        name: 'Pace measure',
        rule: 'Some files do not say how long you were stopped, so their pace includes pauses. You get a warning when this may be true for only one of the runs.',
    },
]

const titleOf = (hasWarning: boolean, hasUnchecked: boolean) => {
    if (hasWarning) return 'Read this comparison with care'
    if (hasUnchecked) return 'Some checks were not possible'
    return 'No large differences in distance, climb, run type or pace measure.'
}

export function CompareNotice({ checks }: Props) {
    const [rulesOpen, setRulesOpen] = useState(false)
    if (checks === null)
        return (
            <Skeleton
                data-testid="compare-notice-loading"
                className="h-24 rounded-[var(--radius-surface-inner)]"
            />
        )

    const warnings = checks.filter((check) => check.outcome === 'differs')
    const unchecked = checks.filter((check) => check.outcome === 'unchecked')

    return (
        <section
            data-testid="compare-notice"
            data-tone={warnings.length > 0 ? 'amber' : 'slate'}
            aria-label="How fair this comparison is"
            className="flex flex-col items-start gap-2 rounded-[var(--radius-surface-inner)] bg-tone-soft p-4 text-sm"
        >
            <h2 data-testid="compare-notice-title" className="font-semibold text-tone-deep">
                {titleOf(warnings.length > 0, unchecked.length > 0)}
            </h2>
            {warnings.length + unchecked.length > 0 && (
                <ul className="space-y-1">
                    {[...warnings, ...unchecked].map((check) => (
                        <li key={check.id} data-testid="compare-notice-message">
                            {check.message}
                        </li>
                    ))}
                </ul>
            )}
            <Button
                type="button"
                variant="link"
                data-testid="compare-rules-open"
                className="h-11 px-0 text-ink underline md:h-11"
                onClick={() => setRulesOpen(true)}
            >
                How runs are compared
            </Button>
            <DetailDrawer
                open={rulesOpen}
                onOpenChange={setRulesOpen}
                title="How runs are compared"
                description="What is checked before you read the differences."
                testId="compare-rules"
            >
                <dl className="space-y-4 text-sm">
                    {CHECK_RULES.map(({ name, rule }) => (
                        <div key={name} className="space-y-1">
                            <dt className="font-semibold">{name}</dt>
                            <dd className="text-muted-foreground">{rule}</dd>
                        </div>
                    ))}
                </dl>
                <p className="text-sm">
                    Route and effort are not compared: two runs of the same distance can be very
                    different.
                </p>
            </DetailDrawer>
        </section>
    )
}
