'use client'

import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { PersonalBests } from '@/modules/dashboard/personal-bests/personal-bests'
import { PersonalBestsCardLoading } from '@/modules/dashboard/personal-bests/personal-bests-card'
import { RunProgress } from '@/modules/dashboard/progress/run-progress'
import { RunProgressLoading } from '@/modules/dashboard/progress/run-progress-view'

type Props = {
    range: ProgressRange
    today: string
}

export function RunTab({ range, today }: Props) {
    return (
        <div data-testid="triathlon-run" className="flex flex-col gap-4">
            <PersonalBests range={range} sport="run" />
            <RunProgress range={range} today={today} />
        </div>
    )
}

export function RunTabLoading() {
    return (
        <div className="flex flex-col gap-4">
            <PersonalBestsCardLoading sport="run" />
            <RunProgressLoading />
        </div>
    )
}
