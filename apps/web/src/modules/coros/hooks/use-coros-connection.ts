'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { SYNC_START_MESSAGE } from '@roxcoach/bff/core/constants/sync.constants'
import { pollWhileSyncing } from '@/lib/sync-state'
import { useTRPC } from '@/lib/trpc'
import { corosSyncMessage, messageForCorosError } from '@/modules/coros/utils/coros-ui.utils'
import { useClearCorosActivities } from '@/modules/coros/hooks/use-clear-coros-activities'
import { useCorosSync } from '@/modules/coros/hooks/use-coros-sync'

const SYNC_ERROR_TOAST_ID = 'coros-sync-error'

export function useCorosConnection() {
    const trpc = useTRPC()
    const queryClient = useQueryClient()
    const query = useQuery(
        trpc.coros.getConnectionStatus.queryOptions(undefined, {
            refetchInterval: (current) => pollWhileSyncing(current.state.data),
        })
    )
    const corosSync = useCorosSync({
        sync: query.data?.sync,
        onStarted: () => toast.info(SYNC_START_MESSAGE),
        onInProgress: (message) => toast.info(message),
        onFailed: (message) => toast.error(message, { id: SYNC_ERROR_TOAST_ID }),
    })
    const countQuery = useQuery(trpc.coros.getActivityCount.queryOptions())
    const clearActivities = useClearCorosActivities()
    const disconnectMutation = useMutation(trpc.coros.disconnect.mutationOptions())
    const [confirmDisconnect, setConfirmDisconnect] = useState(false)

    // The failure of the last stored run (a sync that ended while the page was closed) is toasted
    // once; a fresh failure shares the id, so it is not toasted twice.
    const syncError = corosSync.errorMessage
    useEffect(() => {
        if (syncError) toast.error(syncError, { id: SYNC_ERROR_TOAST_ID })
    }, [syncError])

    const disconnect = async () => {
        try {
            await disconnectMutation.mutateAsync()
        } catch (error) {
            toast.error(
                messageForCorosError({ message: error instanceof Error ? error.message : '' })
            )
            disconnectMutation.reset()
            return
        }

        disconnectMutation.reset()
        setConfirmDisconnect(false)
        corosSync.clearResult()
        await queryClient.invalidateQueries(trpc.coros.getConnectionStatus.queryFilter())
    }

    return {
        query,
        syncMessage: corosSync.syncResult ? corosSyncMessage(corosSync.syncResult) : null,
        confirmDisconnect,
        isSyncing: corosSync.isSyncing,
        isDisconnecting: disconnectMutation.isPending,
        activityCount: countQuery.data?.count,
        clearActivities,
        sync: corosSync.sync,
        clearError: corosSync.clearError,
        disconnect,
        setConfirmDisconnect,
    }
}
