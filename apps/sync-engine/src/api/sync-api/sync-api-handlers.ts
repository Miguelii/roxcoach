import { Effect, Layer } from 'effect'
import { HttpApiBuilder } from 'effect/http-api'
import { syncJobId } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { SyncApiAuthLive } from '@sync-engine/api/sync-api/bearer-auth'
import {
    KnownSyncProviderLive,
    RequestedSyncProvider,
} from '@sync-engine/api/sync-api/known-sync-provider'
import { QueueUnavailable, RedisUnavailable, SyncApi } from '@sync-engine/api/sync-api/sync-api'
import { SyncQueues } from '@sync-engine/api/sync-queues'
import { RedisPing } from '@sync-engine/shared/redis'

const HealthGroupLive = HttpApiBuilder.group(SyncApi, 'health', (handlers) =>
    Effect.gen(function* () {
        const redis = yield* RedisPing
        return handlers
            .handle('health', () =>
                redis.ping.pipe(
                    Effect.as({ status: 'ok' as const }),
                    Effect.tapError((error) =>
                        Effect.logError('Redis did not answer the health ping', {
                            cause: error.cause,
                        })
                    ),
                    Effect.mapError(() => new RedisUnavailable())
                )
            )
            .handle('live', () => Effect.succeed({ status: 'ok' as const }))
    })
)

const SyncsGroupLive = HttpApiBuilder.group(SyncApi, 'syncs', (handlers) =>
    Effect.gen(function* () {
        const queues = yield* SyncQueues
        return handlers.handle('enqueue', ({ payload }) =>
            Effect.gen(function* () {
                const provider = yield* RequestedSyncProvider
                return yield* queues.add(provider, payload, syncJobId(provider, payload)).pipe(
                    Effect.tapError((error) =>
                        Effect.logError('Could not prepare the sync worker or add the sync job', {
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
    Layer.provide(Layer.mergeAll(SyncApiAuthLive, KnownSyncProviderLive))
)
