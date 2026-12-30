'use client'

import { toast } from 'sonner'
import { useQuery } from '@tanstack/react-query'
import { SYNC_START_MESSAGE } from '@roxcoach/bff/core/constants/sync.constants'
import { pollWhileSyncing } from '@/lib/sync-state'
import { useTRPC } from '@/lib/trpc'
import { corosSyncMessage } from '@/modules/coros/utils/coros-ui.utils'
import { useCorosSync } from '@/modules/coros/hooks/use-coros-sync'
import type { SyncSource } from '@/types/sync-source'

export function useSyncCoros(): SyncSource {
    const trpc = useTRPC()
    const { data } = useQuery(
        trpc.coros.getConnectionStatus.queryOptions(undefined, {
            refetchInterval: (query) => pollWhileSyncing(query.state.data),
        })
    )
    const coros = useCorosSync({
        sync: data?.sync,
        onStarted: () => toast.info(SYNC_START_MESSAGE),
        onInProgress: (message) => toast.info(message),
        onSynced: (result) => {
            const message = corosSyncMessage(result)
            if (result.remaining > 0) toast.info(message)
            else toast.success(`COROS synced: ${message}`)
        },
        onFailed: (message) => toast.error(message),
    })

    return {
        id: 'coros',
        name: 'COROS',
        // Loading and failed count as disconnected, which keeps the row out of the list: COROS may
        // be switched off, and then it must not appear at all.
        status: data?.connected ? 'connected' : 'disconnected',
        lastSyncedAt: data?.lastSyncedAt ?? null,
        isSyncing: coros.isSyncing,
        sync: coros.sync,
    }
}
