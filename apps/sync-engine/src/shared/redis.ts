import { Context, Data, Duration, Effect, Layer, Redacted } from 'effect'
import { Redis } from 'ioredis'

export class RedisUnavailableError extends Data.TaggedError('RedisUnavailableError')<{
    cause: unknown
}> {}

export class RedisConnection extends Context.Service<RedisConnection, Redis>()(
    'sync-engine/RedisConnection'
) {}

export class RedisPing extends Context.Service<
    RedisPing,
    { readonly ping: Effect.Effect<void, RedisUnavailableError> }
>()('sync-engine/RedisPing') {}

// quit() waits for the offline queue, which never drains while Redis is unreachable. Past this bound the
// connection is dropped instead, losing only commands that could not have been sent anyway.
const REDIS_QUIT_TIMEOUT = Duration.seconds(5)

const createRedisConnection = (url: string, failFast: boolean) =>
    new Redis(url, {
        maxRetriesPerRequest: null,
        // Failing fast while Redis is down makes an enqueue answer 503 instead of waiting.
        enableOfflineQueue: !failFast,
    })

const quitOrDisconnect = (connection: Redis, quitTimeout: Duration.Input) =>
    Effect.tryPromise(() => connection.quit()).pipe(
        Effect.timeout(quitTimeout),
        Effect.asVoid,
        Effect.catch((error) =>
            Effect.logError('Redis did not quit, disconnecting', { cause: error }).pipe(
                Effect.andThen(Effect.sync(() => connection.disconnect()))
            )
        )
    )

export const releaseRedisConnection = (connection: Redis, quitTimeout: Duration.Input) =>
    connection.status === 'end' ? Effect.void : quitOrDisconnect(connection, quitTimeout)

export const redisConnectionLayer = (url: Redacted.Redacted<string>, failFast: boolean) =>
    Layer.effect(
        RedisConnection,
        Effect.acquireRelease(
            Effect.sync(() => createRedisConnection(Redacted.value(url), failFast)),
            (connection) => releaseRedisConnection(connection, REDIS_QUIT_TIMEOUT)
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
