'use client'

import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { PersonalBests } from '@/modules/dashboard-personal-bests/components/personal-bests'
import { PersonalBestsCardLoading } from '@/modules/dashboard-personal-bests/components/personal-bests-card'
import { CardCell, CardGrid } from '@/modules/dashboard-progress/components/shared/card-grid'
import { RunProgress } from '@/modules/dashboard-progress/components/run/run-progress'
import { RunProgressLoading } from '@/modules/dashboard-progress/components/run/run-progress-view'

type Props = {
    range: ProgressRange
    today: string
}

export function RunTab({ range, today }: Props) {
    return (
        <CardGrid testId="triathlon-run">
            <CardCell width="half">
                <PersonalBests range={range} sport="run" />
            </CardCell>
            <RunProgress range={range} today={today} />
        </CardGrid>
    )
}

export function RunTabLoading() {
    return (
        <CardGrid>
            <CardCell width="half">
                <PersonalBestsCardLoading sport="run" />
            </CardCell>
            <RunProgressLoading />
        </CardGrid>
    )
}
