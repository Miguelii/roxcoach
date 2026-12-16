import { randomUUID } from 'node:crypto'
import { makeFakeAdminDb, ok, type Call, type Json } from '@roxcoach/bff/lib/fake-admin-db'
import type { User } from '@supabase/supabase-js'
import { encryptCorosSecret } from '@roxcoach/bff/modules/coros/utils/credentials.utils'
import { ORIGIN } from '@roxcoach/bff/modules/coros/services/__tests__/coros-api-fixtures'

export type Row = { [key: string]: Json }

export const KEY = Buffer.alloc(32, 7).toString('base64')
export const NOW = new Date('2026-12-16T10:00:00.000Z')
export const STARTED_AT = '2026-12-16T09:59:00.000Z'
// SAFETY: the services only read `id` of the user.
export const USER = { id: randomUUID() } as User

export const connectionRow = (overrides: Row = {}) => ({
    issuer: ORIGIN,
    client_id: 'client-1',
    encrypted_access_token: encryptCorosSecret('access-1', KEY),
    encrypted_refresh_token: encryptCorosSecret('refresh-1', KEY),
    access_token_expires_at: '2027-01-10T00:00:00+00:00',
    needs_reconnect: false,
    synced_through: null,
    last_synced_at: null,
    sync_status: 'running',
    sync_started_at: STARTED_AT,
    sync_finished_at: null,
    sync_result: null,
    sync_error: null,
    ...overrides,
})

export const makeConnectionDb = (row: Row | null) =>
    makeFakeAdminDb((call: Call) => ok(call.op === 'select' ? row : { user_id: USER.id }))
