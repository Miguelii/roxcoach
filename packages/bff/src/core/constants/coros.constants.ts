import { z } from 'zod'

export const corosSyncResultSchema = z.object({
    imported: z.number().int().nonnegative(),
    skipped: z.number().int().nonnegative(),
    remaining: z.number().int().nonnegative(),
    quotaReached: z.boolean(),
})

export type CorosSyncResult = z.infer<typeof corosSyncResultSchema>

export const COROS_SYNC_IN_PROGRESS_MESSAGE = 'A COROS sync is already running'

export const COROS_CONNECT_RESULTS = ['connected', 'denied', 'expired', 'failed'] as const

export type CorosConnectResult = (typeof COROS_CONNECT_RESULTS)[number]

export const COROS_OAUTH_START_PATH = '/api/coros/oauth/start'
export const COROS_OAUTH_CALLBACK_PATH = '/api/coros/oauth/callback'
