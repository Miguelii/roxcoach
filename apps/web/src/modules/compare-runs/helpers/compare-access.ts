import { notFound } from 'next/navigation'
import type { ActivityDTO } from '@roxcoach/bff/modules/training/types'
import { type ComparedIds } from '@/modules/compare-runs/constants/compare-runs.constants'
import { comparedIds } from '@/modules/compare-runs/utils/compare-params.utils'

type ReadActivity = (id: string) => Promise<{ activity: ActivityDTO } | null>

export const requireValidIds = (params: ComparedIds) => {
    const ids = comparedIds(params)
    if (ids === null) notFound()
    return ids
}

// A read that fails is not a missing run: the client query tries it again and toasts the error.
export const requireRuns = async ({ first, second }: ComparedIds, read: ReadActivity) => {
    const isRun = (id: string) =>
        read(id).then(
            (found) => found?.activity.category === 'run',
            () => true
        )
    const answers = await Promise.all(
        [first, second].flatMap((id) => (id === null ? [] : [isRun(id)]))
    )
    if (answers.includes(false)) notFound()
}
