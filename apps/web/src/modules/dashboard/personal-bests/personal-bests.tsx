'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { useTRPC } from '@/lib/trpc'
import { DASHBOARD_QUERY_STALE_TIME } from '@/modules/dashboard/constants'
import {
    PersonalBestsCard,
    PersonalBestsCardLoading,
} from '@/modules/dashboard/personal-bests/personal-bests-card'

type Props = {
    range: ProgressRange
}

export function PersonalBests({ range }: Props) {
    const trpc = useTRPC()
    const query = useQuery(
        trpc.training.getPersonalBests.queryOptions(
            { range, sport: 'run' },
            {
                staleTime: DASHBOARD_QUERY_STALE_TIME,
                placeholderData: keepPreviousData,
                meta: { errorMessage: 'Could not load your personal bests.' },
            }
        )
    )

    if (query.data === undefined && query.isPending) return <PersonalBestsCardLoading />
    if (query.data === undefined) return null

    return (
        <PersonalBestsCard
            data={query.data}
            range={range}
            isPreviousRange={query.isPlaceholderData}
        />
    )
}
