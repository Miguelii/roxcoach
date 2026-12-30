'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
    LYFTA_SYNC_IN_PROGRESS_MESSAGE,
    type LyftaSyncResult,
} from '@roxcoach/bff/core/constants/lyfta.constants'
import { type ProviderSyncOptions, useProviderSync } from '@/hooks/use-provider-sync'
import { useTRPC } from '@/lib/trpc'
import {
    lyftaSyncChangedActivities,
    messageForLyftaError,
} from '@/modules/lyfta/utils/lyfta-ui.utils'

export function useLyftaSync(options: ProviderSyncOptions<LyftaSyncResult> = {}) {
    const trpc = useTRPC()
    const queryClient = useQueryClient()
    const mutation = useMutation(trpc.lyfta.syncWorkouts.mutationOptions())

    return useProviderSync({
        ...options,
        mutation,
        inProgressMessage: LYFTA_SYNC_IN_PROGRESS_MESSAGE,
        messageForError: messageForLyftaError,
        changedActivities: lyftaSyncChangedActivities,
        invalidateStatus: () =>
            queryClient.invalidateQueries(trpc.lyfta.getConnectionStatus.queryFilter()),
        invalidateImported: async () => {
            await Promise.all([
                queryClient.invalidateQueries(trpc.lyfta.getActivityCount.queryFilter()),
                queryClient.invalidateQueries(trpc.training.getCalendar.queryFilter()),
                queryClient.invalidateQueries(trpc.training.getStrengthProgress.queryFilter()),
            ])
        },
    })
}
