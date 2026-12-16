import { vercelAdapter } from '@flags-sdk/vercel'
import { flag } from 'flags/next'

export const NEXT_COROS_ENABLED = flag<boolean>({
    key: 'NEXT_COROS_ENABLED',
    description: 'Shows the COROS integration and lets athletes connect and sync',
    defaultValue: false,
    options: [
        { value: false, label: 'Off' },
        { value: true, label: 'On' },
    ],
    adapter: vercelAdapter,
})
