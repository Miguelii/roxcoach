// @vitest-environment node
import { Effect, Exit, Redacted } from 'effect'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { WorkerConfig, WorkerConfigLive } from '@sync-engine/config/worker-config'

const REDIS_URL = 'redis://:redis-secret@localhost:6379'

describe('WorkerConfigLive', () => {
    afterEach(() => {
        vi.unstubAllEnvs()
    })

    it('provides the Redis URL read from the process env, redacted', async () => {
        vi.stubEnv('REDIS_URL', REDIS_URL)

        const config = await Effect.runPromise(Effect.provide(WorkerConfig, WorkerConfigLive))

        expect(String(config.redisUrl)).not.toContain('redis-secret')
        expect(Redacted.value(config.redisUrl)).toBe(REDIS_URL)
    })

    it('validates the process env when the layer is built', async () => {
        vi.stubEnv('REDIS_URL', '')

        const exit = await Effect.runPromiseExit(Effect.provide(WorkerConfig, WorkerConfigLive))

        expect(Exit.isFailure(exit)).toBe(true)
    })
})
