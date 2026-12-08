export type SyncSource = {
    id: string
    name: string
    status: 'loading' | 'error' | 'disconnected' | 'connected'
    lastSyncedAt: string | null
    isSyncing: boolean
    sync: () => Promise<void>
}
