import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { useTRPC } from '@/lib/trpc'
import { DASHBOARD_QUERY_STALE_TIME } from '@/modules/dashboard/constants/dashboard.constants'

export function useRunProgress(range: ProgressRange) {
    const trpc = useTRPC()
    return useQuery(
        trpc.training.getRunProgress.queryOptions(
            { range },
            {
                staleTime: DASHBOARD_QUERY_STALE_TIME,
                placeholderData: keepPreviousData,
                meta: { errorMessage: 'Could not load your running progress.' },
            }
        )
    )
}
