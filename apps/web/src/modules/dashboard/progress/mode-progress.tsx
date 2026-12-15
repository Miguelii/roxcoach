'use client'

import type { DashboardMode } from '@roxcoach/bff/core/constants/athlete.constants'
import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { RunProgress } from '@/modules/dashboard/progress/run-progress'
import { RunProgressLoading } from '@/modules/dashboard/progress/run-progress-view'
import { StrengthProgress } from '@/modules/dashboard/progress/strength-progress'
import { StrengthProgressLoading } from '@/modules/dashboard/progress/strength-progress-view'

type Props = {
    mode: UntabbedMode
    range: ProgressRange
    today: string
}

type LoadingProps = {
    mode: UntabbedMode
}

type UntabbedMode = Exclude<DashboardMode, 'ironman'>

export function ModeProgress({ mode, range, today }: Props) {
    if (mode === 'strength') return <StrengthProgress range={range} />
    return <RunProgress range={range} today={today} />
}

export function ModeProgressLoading({ mode }: LoadingProps) {
    if (mode === 'strength') return <StrengthProgressLoading />
    return <RunProgressLoading />
}
