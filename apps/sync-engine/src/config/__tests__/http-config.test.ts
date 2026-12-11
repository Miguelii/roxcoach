// @vitest-environment node
import { Effect, Exit, Option, Redacted } from 'effect'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSyncEngineHttpEnv } from '@roxcoach/env/presets/sync-engine-http.env'
import { HttpConfig, HttpConfigLive, httpConfigFromEnv } from '@sync-engine/config/http-config'

const TOKEN = 'sync-api-token-0123456789abcdefghij'
const REDIS_URL = 'redis://:redis-secret@localhost:6379'
const BOARD_PASSWORD = 'board-password'

const configFrom = (source: NodeJS.ProcessEnv) =>
    httpConfigFromEnv(createSyncEngineHttpEnv({ REDIS_URL, SYNC_API_TOKEN: TOKEN, ...source }))

describe('httpConfigFromEnv', () => {
    it('keeps the token and the Redis URL redacted', () => {
        const config = configFrom({})

        expect(String(config.syncApiToken)).not.toContain(TOKEN)
        expect(Redacted.value(config.syncApiToken)).toBe(TOKEN)
        expect(String(config.redisUrl)).not.toContain('redis-secret')
        expect(Redacted.value(config.redisUrl)).toBe(REDIS_URL)
    })

    it('reads the port', () => {
        expect(configFrom({}).port).toBe(3001)
        expect(configFrom({ PORT: '8080' }).port).toBe(8080)
    })

    it('has no board when only the user is set', () => {
        expect(Option.isNone(configFrom({ BULL_BOARD_USER: 'admin' }).bullBoard)).toBe(true)
    })

    it('has no board when only the password is set', () => {
        expect(Option.isNone(configFrom({ BULL_BOARD_PASSWORD: BOARD_PASSWORD }).bullBoard)).toBe(
            true
        )
    })

    it('has a board with a redacted password when both are set', () => {
        const bullBoard = configFrom({
            BULL_BOARD_USER: 'admin',
            BULL_BOARD_PASSWORD: BOARD_PASSWORD,
        }).bullBoard

        expect(Option.isSome(bullBoard)).toBe(true)
        const board = Option.getOrThrow(bullBoard)
        expect(board.user).toBe('admin')
        expect(String(board.password)).not.toContain(BOARD_PASSWORD)
        expect(Redacted.value(board.password)).toBe(BOARD_PASSWORD)
    })
})

describe('HttpConfigLive', () => {
    afterEach(() => {
        vi.unstubAllEnvs()
    })

    it('provides the config read from the process env when the layer is built', async () => {
        vi.stubEnv('REDIS_URL', REDIS_URL)
        vi.stubEnv('SYNC_API_TOKEN', TOKEN)

        const config = await Effect.runPromise(Effect.provide(HttpConfig, HttpConfigLive))

        expect(Redacted.value(config.redisUrl)).toBe(REDIS_URL)
        expect(Redacted.value(config.syncApiToken)).toBe(TOKEN)
    })

    it('validates the process env when the layer is built', async () => {
        vi.stubEnv('REDIS_URL', '')
        vi.stubEnv('SYNC_API_TOKEN', '')

        const exit = await Effect.runPromiseExit(Effect.provide(HttpConfig, HttpConfigLive))

        expect(Exit.isFailure(exit)).toBe(true)
    })
})
