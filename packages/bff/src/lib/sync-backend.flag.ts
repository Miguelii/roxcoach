import { vercelAdapter } from '@flags-sdk/vercel'
import { flag } from 'flags/next'

export type SyncBackend = 'sync-engine' | 'trigger'

export const SYNC_BACKEND = flag<SyncBackend>({
    key: 'SYNC_BACKEND',
    description: '',
    defaultValue: 'sync-engine',
    options: [
        { value: 'sync-engine', label: ' Sync Engine' },
        { value: 'trigger', label: 'Trigger.dev' },
    ],
    adapter: vercelAdapter,
})
