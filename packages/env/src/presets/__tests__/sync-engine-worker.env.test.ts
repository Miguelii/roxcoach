// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createSyncEngineWorkerEnv } from '@roxcoach/env/presets/sync-engine-worker.env'

describe('createSyncEngineWorkerEnv', () => {
    it('reads REDIS_URL', () => {
        expect(createSyncEngineWorkerEnv({ REDIS_URL: 'redis://localhost:6379' }).REDIS_URL).toBe(
            'redis://localhost:6379'
        )
    })

    it('rejects a missing REDIS_URL', () => {
        expect(() => createSyncEngineWorkerEnv({})).toThrow()
    })
})
