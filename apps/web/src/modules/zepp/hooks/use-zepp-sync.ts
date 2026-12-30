'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
    ZEPP_SYNC_IN_PROGRESS_MESSAGE,
    type ZeppSyncResult,
} from '@roxcoach/bff/core/constants/zepp.constants'
import { type ProviderSyncOptions, useProviderSync } from '@/hooks/use-provider-sync'
import { invalidateEnduranceQueries } from '@/lib/invalidate-endurance-queries'
import { useTRPC } from '@/lib/trpc'
import { messageForZeppError, zeppSyncChangedActivities } from '@/modules/zepp/utils/zepp-ui.utils'

export function useZeppSync(options: ProviderSyncOptions<ZeppSyncResult> = {}) {
    const trpc = useTRPC()
    const queryClient = useQueryClient()
    const mutation = useMutation(trpc.zepp.syncActivities.mutationOptions())

    return useProviderSync({
        ...options,
        mutation,
        inProgressMessage: ZEPP_SYNC_IN_PROGRESS_MESSAGE,
        messageForError: messageForZeppError,
        changedActivities: zeppSyncChangedActivities,
        invalidateStatus: () =>
            queryClient.invalidateQueries(trpc.zepp.getConnectionStatus.queryFilter()),
        invalidateImported: async () => {
            await Promise.all([
                queryClient.invalidateQueries(trpc.athlete.getProfile.queryFilter()),
                queryClient.invalidateQueries(trpc.zepp.getActivityCount.queryFilter()),
                invalidateEnduranceQueries(queryClient, trpc),
            ])
        },
    })
}
