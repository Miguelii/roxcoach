import { Effect, Layer } from 'effect'
import { HttpApiBuilder } from 'effect/http-api'
import { SYNC_PROVIDERS, type SyncProvider } from '@roxcoach/bff/core/constants/sync.constants'
import { syncJobId } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { SyncApiAuthLive } from '@sync-engine/http/bearer-auth'
import {
    QueueUnavailable,
    RedisUnavailable,
    SyncApi,
    UnknownProvider,
} from '@sync-engine/http/sync-api'
import { SyncQueues } from '@sync-engine/queues/sync-queues'
import { RedisPing } from '@sync-engine/redis/redis'

const isSyncProvider = (value: string): value is SyncProvider =>
    SYNC_PROVIDERS.some((provider) => provider === value)

const HealthGroupLive = HttpApiBuilder.group(SyncApi, 'health', (handlers) =>
    Effect.gen(function* () {
        const redis = yield* RedisPing
        return handlers.handle('health', () =>
            redis.ping.pipe(
                Effect.as({ status: 'ok' as const }),
                Effect.mapError(() => new RedisUnavailable())
            )
        )
    })
)

const SyncsGroupLive = HttpApiBuilder.group(SyncApi, 'syncs', (handlers) =>
    Effect.gen(function* () {
        const queues = yield* SyncQueues
        return handlers.handle('enqueue', ({ params, payload }) =>
            Effect.gen(function* () {
                const { provider } = params
                if (!isSyncProvider(provider)) {
                    return yield* new UnknownProvider({ provider })
                }
                return yield* queues.add(provider, payload, syncJobId(provider, payload)).pipe(
                    Effect.tapError((error) =>
                        Effect.logError('Could not add the sync job', {
                            provider,
                            cause: error.cause,
                        })
                    ),
                    Effect.mapError(() => new QueueUnavailable())
                )
            })
        )
    })
)

export const SyncApiLive = HttpApiBuilder.layer(SyncApi).pipe(
    Layer.provide(Layer.mergeAll(HealthGroupLive, SyncsGroupLive)),
    Layer.provide(SyncApiAuthLive)
)
