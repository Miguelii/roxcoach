import { Context, Effect, Layer, Redacted } from 'effect'
import type { Redis } from 'ioredis'
import { RedisUnavailableError } from '@sync-engine/errors'
import { createRedisConnection } from '@sync-engine/queues/redis-connection'

export class RedisConnection extends Context.Service<RedisConnection, Redis>()(
    'sync-engine/RedisConnection'
) {}

export class RedisPing extends Context.Service<
    RedisPing,
    { readonly ping: Effect.Effect<void, RedisUnavailableError> }
>()('sync-engine/RedisPing') {}

export const redisConnectionLayer = (url: Redacted.Redacted<string>, failFast: boolean) =>
    Layer.effect(
        RedisConnection,
        Effect.acquireRelease(
            Effect.sync(() => createRedisConnection(Redacted.value(url), { failFast })),
            (connection) => Effect.tryPromise(() => connection.quit()).pipe(Effect.ignore)
        )
    )

export const RedisPingLive = Layer.effect(
    RedisPing,
    Effect.gen(function* () {
        const connection = yield* RedisConnection
        return {
            ping: Effect.tryPromise({
                try: () => connection.ping(),
                catch: (cause) => new RedisUnavailableError({ cause }),
            }).pipe(Effect.asVoid),
        }
    })
)
