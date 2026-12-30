'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
    COROS_SYNC_IN_PROGRESS_MESSAGE,
    type CorosSyncResult,
} from '@roxcoach/bff/core/constants/coros.constants'
import { type ProviderSyncOptions, useProviderSync } from '@/hooks/use-provider-sync'
import { invalidateEnduranceQueries } from '@/lib/invalidate-endurance-queries'
import { useTRPC } from '@/lib/trpc'
import {
    corosSyncChangedActivities,
    messageForCorosError,
} from '@/modules/coros/utils/coros-ui.utils'

export function useCorosSync(options: ProviderSyncOptions<CorosSyncResult> = {}) {
    const trpc = useTRPC()
    const queryClient = useQueryClient()
    const mutation = useMutation(trpc.coros.syncActivities.mutationOptions())

    return useProviderSync({
        ...options,
        mutation,
        inProgressMessage: COROS_SYNC_IN_PROGRESS_MESSAGE,
        messageForError: messageForCorosError,
        changedActivities: corosSyncChangedActivities,
        invalidateStatus: () =>
            queryClient.invalidateQueries(trpc.coros.getConnectionStatus.queryFilter()),
        invalidateImported: async () => {
            await Promise.all([
                queryClient.invalidateQueries(trpc.athlete.getProfile.queryFilter()),
                queryClient.invalidateQueries(trpc.coros.getActivityCount.queryFilter()),
                invalidateEnduranceQueries(queryClient, trpc),
            ])
        },
    })
}
