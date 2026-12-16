// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { Effect } from 'effect'
import { disconnectCoros } from '@roxcoach/bff/modules/coros/services/coros-connection.service'
import { getCorosConnectionStatus } from '@roxcoach/bff/modules/coros/services/get-coros-connection-status.service'
import {
    makeCorosApi,
    WIRE_METADATA,
} from '@roxcoach/bff/modules/coros/services/__tests__/coros-api-fixtures'
import {
    connectionRow,
    KEY,
    makeConnectionDb,
    NOW,
    USER,
    type Row,
} from '@roxcoach/bff/modules/coros/services/__tests__/coros-connection-fixtures'

const setup = (row: Row | null, enabled = true, failingApi = false) => {
    const db = makeConnectionDb(row)
    const { api, calls } = makeCorosApi(() =>
        failingApi ? new Error('offline') : Response.json(WIRE_METADATA)
    )
    const dependencies = {
        createAdminClient: () => db.supabase,
        encryptionKey: KEY,
        isEnabled: async () => enabled,
        api,
        now: () => NOW,
    }
    return { db, calls, dependencies }
}

describe('getCorosConnectionStatus', () => {
    it('reports a connection without any credential', async () => {
        const { dependencies } = setup(connectionRow({ last_synced_at: '2026-12-15T08:00:00Z' }))

        const status = await Effect.runPromise(getCorosConnectionStatus(USER, dependencies))

        expect(status).toMatchObject({
            available: true,
            connected: true,
            needsReconnect: false,
            lastSyncedAt: '2026-12-15T08:00:00Z',
            sync: { status: 'running' },
        })
        expect(JSON.stringify(status)).not.toMatch(/encrypted|client|issuer/u)
    })

    it('reports a revoked authorization as not connected but recoverable', async () => {
        const { dependencies } = setup(connectionRow({ needs_reconnect: true }))

        expect(await Effect.runPromise(getCorosConnectionStatus(USER, dependencies))).toMatchObject(
            { connected: false, needsReconnect: true }
        )
    })

    it('reports an athlete without a connection', async () => {
        const { dependencies } = setup(null)

        expect(await Effect.runPromise(getCorosConnectionStatus(USER, dependencies))).toMatchObject(
            { connected: false, needsReconnect: false, sync: { status: 'idle' } }
        )
    })

    it('reads nothing while the integration is off', async () => {
        const { db, dependencies } = setup(connectionRow(), false)

        expect(await Effect.runPromise(getCorosConnectionStatus(USER, dependencies))).toMatchObject(
            { available: false, connected: false }
        )
        expect(db.calls).toHaveLength(0)
    })
})

describe('disconnectCoros', () => {
    it('deletes only the connection of the athlete, then revokes the token', async () => {
        const { db, calls, dependencies } = setup(connectionRow())

        await Effect.runPromise(disconnectCoros(USER, dependencies))

        const writes = db.calls.filter((call) => call.op !== 'select')
        expect(writes).toMatchObject([
            { table: 'coros_connections', op: 'delete', filters: [['user_id', USER.id]] },
        ])
        expect(calls.at(-1)?.url).toBe(WIRE_METADATA.revocation_endpoint)
        expect(calls.at(-1)?.body).toContain('token=refresh-1')
    })

    it('still disconnects when COROS cannot be reached', async () => {
        const { db, dependencies } = setup(connectionRow(), true, true)

        await Effect.runPromise(disconnectCoros(USER, dependencies))

        expect(db.calls.some((call) => call.op === 'delete')).toBe(true)
    })
})
