// @vitest-environment node
import { Effect, Redacted } from 'effect'
import { describe, expect, it } from 'vitest'
import { WorkerConfig, WorkerConfigLive } from '@sync-engine/config/worker-config'

describe('WorkerConfigLive', () => {
    it('provides the Redis URL read from the process env, redacted', async () => {
        const config = await Effect.runPromise(Effect.provide(WorkerConfig, WorkerConfigLive))

        expect(String(config.redisUrl)).not.toContain(process.env.REDIS_URL)
        expect(Redacted.value(config.redisUrl)).toBe(process.env.REDIS_URL)
    })
})
