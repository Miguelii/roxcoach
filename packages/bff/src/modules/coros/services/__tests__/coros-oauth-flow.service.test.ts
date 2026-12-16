// @vitest-environment node
import { createHash, randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { Effect, Exit } from 'effect'
import type { User } from '@supabase/supabase-js'
import { makeFakeAdminDb, ok, type Json } from '@roxcoach/bff/lib/fake-admin-db'
import { failureTag } from '@roxcoach/bff/lib/tests-utils'
import {
    completeCorosAuthorization,
    startCorosAuthorization,
} from '@roxcoach/bff/modules/coros/services/coros-oauth-flow.service'
import {
    makeCorosApi,
    ORIGIN,
    WIRE_METADATA,
    WIRE_TOKENS,
} from '@roxcoach/bff/modules/coros/services/__tests__/coros-api-fixtures'
import {
    KEY,
    NOW,
    USER,
    type Row,
} from '@roxcoach/bff/modules/coros/services/__tests__/coros-connection-fixtures'
import {
    decryptCorosSecret,
    encryptCorosSecret,
} from '@roxcoach/bff/modules/coros/utils/credentials.utils'

const CALLBACK = 'https://roxcoach.test/api/coros/oauth/callback'
const STATE = 'state-1'
const STATE_HASH = createHash('sha256').update(STATE).digest('hex')

const pendingState = (userId: string): Row => ({
    user_id: userId,
    state_hash: STATE_HASH,
    issuer: ORIGIN,
    client_id: 'client-1',
    encrypted_verifier: encryptCorosSecret('verifier-1', KEY),
    expires_at: '2026-12-16T10:05:00+00:00',
})

// A pending state is deleted by the first call whose user and hash match, like the real table.
const setup = (overrides: Row = {}, tokenStatus = 200) => {
    let pending: Row | null = { ...pendingState(USER.id), ...overrides }
    const db = makeFakeAdminDb((call) => {
        if (call.table !== 'coros_oauth_states' || call.op !== 'delete') return ok()
        const matches = call.filters.every(
            ([column, value]: [string, Json]) => pending !== null && pending[column] === value
        )
        if (!matches) return ok()
        const row = pending
        pending = null
        return ok(row)
    })
    const { api, calls } = makeCorosApi((call) => {
        if (call.url.includes('.well-known')) return Response.json(WIRE_METADATA)
        if (call.url.endsWith('/register')) return Response.json({ client_id: 'client-1' })
        return Response.json(tokenStatus === 200 ? WIRE_TOKENS : { error: 'x' }, {
            status: tokenStatus,
        })
    })
    const dependencies = {
        createAdminClient: () => db.supabase,
        encryptionKey: KEY,
        isEnabled: async () => true,
        api,
        now: () => NOW,
    }
    const writes = () => db.calls.filter((call) => call.table === 'coros_connections')
    return { db, calls, dependencies, writes }
}

type Callback = { state: string | null; code: string | null; denied: boolean }

const GRANTED: Callback = { state: STATE, code: 'code-1', denied: false }

const complete = (
    dependencies: ReturnType<typeof setup>['dependencies'],
    callback: Callback = GRANTED,
    user: User = USER
) => Effect.runPromiseExit(completeCorosAuthorization(user, callback, CALLBACK, dependencies))

describe('startCorosAuthorization', () => {
    it('stores a hashed state and an encrypted verifier, and sends the athlete to the region', async () => {
        const { db, dependencies } = setup()

        const url = new URL(
            await Effect.runPromise(startCorosAuthorization(USER, CALLBACK, dependencies))
        )

        const state = url.searchParams.get('state') ?? ''
        const [write] = db.calls
        expect(url.origin).toBe(ORIGIN)
        expect(url.searchParams.get('redirect_uri')).toBe(CALLBACK)
        expect(write).toMatchObject({
            table: 'coros_oauth_states',
            op: 'upsert',
            payload: {
                user_id: USER.id,
                state_hash: createHash('sha256').update(state).digest('hex'),
                issuer: ORIGIN,
                client_id: 'client-1',
                expires_at: '2026-12-16T10:10:00.000Z',
            },
        })
        expect(JSON.stringify(write.payload)).not.toContain(state)
    })

    it('sends the challenge of the stored verifier', async () => {
        const { db, dependencies } = setup()

        const url = new URL(
            await Effect.runPromise(startCorosAuthorization(USER, CALLBACK, dependencies))
        )

        const payload = JSON.parse(JSON.stringify(db.calls[0].payload))
        const verifier = decryptCorosSecret(payload.encrypted_verifier, KEY)
        expect(url.searchParams.get('code_challenge')).toBe(
            createHash('sha256').update(verifier).digest('base64url')
        )
    })

    it.each([
        ['the integration is off', { isEnabled: async () => false }],
        ['there is no encryption key', { encryptionKey: undefined }],
    ])('contacts nobody when %s', async (_case, override) => {
        const { db, calls, dependencies } = setup()

        const exit = await Effect.runPromiseExit(
            startCorosAuthorization(USER, CALLBACK, { ...dependencies, ...override })
        )

        expect(failureTag(exit)).toBe('CorosConfigurationError')
        expect(calls).toHaveLength(0)
        expect(db.calls).toHaveLength(0)
    })
})

describe('completeCorosAuthorization', () => {
    it('exchanges the code and stores encrypted tokens for the user of the state', async () => {
        const { dependencies, writes } = setup()

        const exit = await complete(dependencies)

        expect(exit).toMatchObject({ value: 'connected' })
        expect(writes()).toHaveLength(1)
        expect(writes()[0]).toMatchObject({
            op: 'upsert',
            payload: {
                user_id: USER.id,
                issuer: ORIGIN,
                client_id: 'client-1',
                needs_reconnect: false,
                synced_through: null,
                access_token_expires_at: '2027-01-15T09:59:59.000Z',
            },
        })
        expect(JSON.stringify(writes()[0].payload)).not.toMatch(/access-1|refresh-1/u)
    })

    it.each([
        ['a missing state', { ...GRANTED, state: null }],
        ['another state', { ...GRANTED, state: 'other' }],
        ['a missing code', { ...GRANTED, code: null }],
    ])('refuses %s without asking for tokens', async (_case, callback) => {
        const { calls, dependencies, writes } = setup()

        expect(failureTag(await complete(dependencies, callback))).toBe('CorosOAuthStateError')
        expect(calls).toHaveLength(0)
        expect(writes()).toHaveLength(0)
    })

    it('refuses an expired state', async () => {
        const { calls, dependencies } = setup({ expires_at: '2026-12-16T09:59:59+00:00' })

        expect(failureTag(await complete(dependencies))).toBe('CorosOAuthStateError')
        expect(calls).toHaveLength(0)
    })

    it('refuses the state of another athlete and leaves it usable', async () => {
        const { dependencies } = setup()
        // SAFETY: the service only reads `id` of the user.
        const other = { id: randomUUID() } as User

        expect(failureTag(await complete(dependencies, GRANTED, other))).toBe(
            'CorosOAuthStateError'
        )
        expect(await complete(dependencies)).toMatchObject({ value: 'connected' })
    })

    it('lets only one of two concurrent callbacks through', async () => {
        const { dependencies, writes } = setup()

        const exits = await Promise.all([complete(dependencies), complete(dependencies)])

        expect(exits.filter((exit) => Exit.isSuccess(exit))).toHaveLength(1)
        expect(writes()).toHaveLength(1)
    })

    it('consumes the state when the athlete refuses, and stores nothing', async () => {
        const { dependencies, writes } = setup()

        expect(
            await complete(dependencies, { state: STATE, code: null, denied: true })
        ).toMatchObject({ value: 'denied' })
        expect(failureTag(await complete(dependencies))).toBe('CorosOAuthStateError')
        expect(writes()).toHaveLength(0)
    })

    it('stores nothing and leaks nothing when COROS refuses the code', async () => {
        const { dependencies, writes } = setup({}, 400)

        const exit = await complete(dependencies)

        expect(failureTag(exit)).toBe('CorosSessionExpiredError')
        expect(JSON.stringify(exit)).not.toMatch(/code-1|verifier-1/u)
        expect(writes()).toHaveLength(0)
    })
})
