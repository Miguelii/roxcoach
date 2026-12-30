'use client'

import { toast } from 'sonner'
import { useQuery } from '@tanstack/react-query'
import { SYNC_START_MESSAGE } from '@roxcoach/bff/core/constants/sync.constants'
import { useTRPC } from '@/lib/trpc'
import type { SyncSource } from '@/types/sync-source'
import { pollWhileSyncing } from '@/lib/sync-state'
import { useZeppSync } from '@/modules/zepp/hooks/use-zepp-sync'
import { zeppSyncMessage } from '@/modules/zepp/utils/zepp-ui.utils'

export function useSyncZepp(): SyncSource {
    const trpc = useTRPC()
    const connection = useQuery(
        trpc.zepp.getConnectionStatus.queryOptions(undefined, {
            refetchInterval: (query) => pollWhileSyncing(query.state.data),
        })
    )
    const zepp = useZeppSync({
        sync: connection.data?.sync,
        onStarted: () => toast.info(SYNC_START_MESSAGE),
        onInProgress: (message) => toast.info(message),
        onSynced: (result) => {
            const message = zeppSyncMessage(result)
            if (result.remaining > 0) toast.info(message)
            else toast.success(`Zepp synced: ${message}`)
        },
        onFailed: (message) => toast.error(message),
    })

    let status: SyncSource['status'] = 'loading'
    if (connection.isError) status = 'error'
    else if (!connection.isPending && connection.data)
        status = connection.data.connected ? 'connected' : 'disconnected'

    return {
        id: 'zepp',
        name: 'Zepp',
        status,
        lastSyncedAt: connection.data?.lastSyncedAt ?? null,
        isSyncing: zepp.isSyncing,
        sync: zepp.sync,
    }
}
