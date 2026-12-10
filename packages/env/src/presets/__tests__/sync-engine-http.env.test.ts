// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createSyncEngineHttpEnv } from '@roxcoach/env/presets/sync-engine-http.env'

const VALID_SOURCE = {
    REDIS_URL: 'redis://localhost:6379',
    SYNC_API_TOKEN: 'a'.repeat(32),
}

describe('createSyncEngineHttpEnv', () => {
    it('defaults PORT to 3001 and leaves the board credentials unset when empty', () => {
        const env = createSyncEngineHttpEnv({
            ...VALID_SOURCE,
            BULL_BOARD_USER: '',
            BULL_BOARD_PASSWORD: '',
        })

        expect(env.PORT).toBe(3001)
        expect(env.BULL_BOARD_USER).toBeUndefined()
        expect(env.BULL_BOARD_PASSWORD).toBeUndefined()
    })

    it('coerces PORT to a number', () => {
        expect(createSyncEngineHttpEnv({ ...VALID_SOURCE, PORT: '8080' }).PORT).toBe(8080)
    })

    it('rejects a token shorter than 32 characters', () => {
        expect(() =>
            createSyncEngineHttpEnv({ ...VALID_SOURCE, SYNC_API_TOKEN: 'short-token' })
        ).toThrow()
    })

    it('rejects a Redis URL that is not a URL', () => {
        expect(() => createSyncEngineHttpEnv({ ...VALID_SOURCE, REDIS_URL: 'not a url' })).toThrow()
    })
})
