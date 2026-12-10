// @vitest-environment node
import { Context, Effect, Exit, Layer, Redacted, Scope } from 'effect'
import { Redis } from 'ioredis'
import { describe, expect, it } from 'vitest'
import {
    RedisConnection,
    RedisPing,
    RedisPingLive,
    redisConnectionLayer,
} from '@sync-engine/redis/redis'

const LAZY_REDIS_URL = Redacted.make('redis://localhost:6379/?lazyConnect=true')

const buildRedisConnection = (failFast: boolean) =>
    Effect.gen(function* () {
        const scope = yield* Scope.make()
        const context = yield* Layer.buildWithScope(
            redisConnectionLayer(LAZY_REDIS_URL, failFast),
            scope
        )
        return { scope, connection: Context.get(context, RedisConnection) }
    })

describe('redisConnectionLayer', () => {
    it('retries commands forever and fails fast without an offline queue', async () => {
        const { scope, connection } = await Effect.runPromise(buildRedisConnection(true))

        expect(connection.options.maxRetriesPerRequest).toBeNull()
        expect(connection.options.enableOfflineQueue).toBe(false)

        connection.disconnect()
        await Effect.runPromise(Scope.close(scope, Exit.void))
        expect(connection.status).toBe('end')
    })

    it('keeps the offline queue when not failing fast', async () => {
        const { scope, connection } = await Effect.runPromise(buildRedisConnection(false))

        expect(connection.options.enableOfflineQueue).toBe(true)

        connection.disconnect()
        await Effect.runPromise(Scope.close(scope, Exit.void))
    })
})

describe('RedisPingLive', () => {
    it('fails with RedisUnavailableError when the connection is closed', async () => {
        const connection = new Redis({ lazyConnect: true, maxRetriesPerRequest: null })
        connection.disconnect()
        const layer = RedisPingLive.pipe(Layer.provide(Layer.succeed(RedisConnection, connection)))

        const error = await Effect.runPromise(
            RedisPing.use((redisPing) => redisPing.ping).pipe(Effect.flip, Effect.provide(layer))
        )

        expect(error._tag).toBe('RedisUnavailableError')
    })
})
