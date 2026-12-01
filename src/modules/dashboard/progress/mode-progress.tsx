'use client'

import type { DashboardMode } from '@/_bff/core/constants/athlete.constants'
import type { ProgressRange } from '@/_bff/core/constants/progress.constants'
import { IronmanProgress } from '@/modules/dashboard/progress/ironman-progress'
import { IronmanProgressLoading } from '@/modules/dashboard/progress/ironman-progress-view'
import { RunProgress } from '@/modules/dashboard/progress/run-progress'
import { RunProgressLoading } from '@/modules/dashboard/progress/run-progress-view'
import { StrengthProgress } from '@/modules/dashboard/progress/strength-progress'
import { StrengthProgressLoading } from '@/modules/dashboard/progress/strength-progress-view'

type Props = {
    mode: DashboardMode
    range: ProgressRange
    today: string
}

type LoadingProps = {
    mode: DashboardMode
}

/** The progress section of the dashboard mode. */
export function ModeProgress({ mode, range, today }: Props) {
    if (mode === 'run') return <RunProgress range={range} today={today} />
    if (mode === 'strength') return <StrengthProgress range={range} />
    return <IronmanProgress range={range} today={today} />
}

/** The loading layout of the dashboard mode. */
export function ModeProgressLoading({ mode }: LoadingProps) {
    if (mode === 'run') return <RunProgressLoading />
    if (mode === 'strength') return <StrengthProgressLoading />
    return <IronmanProgressLoading />
}
