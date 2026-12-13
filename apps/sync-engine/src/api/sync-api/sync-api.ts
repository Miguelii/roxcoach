import { Schema } from 'effect'
import {
    HttpApi,
    HttpApiEndpoint,
    HttpApiError,
    HttpApiGroup,
    HttpApiSchema,
    OpenApi,
} from 'effect/http-api'
import { SYNC_PROVIDERS } from '@roxcoach/bff/core/constants/sync.constants'
import { SyncApiAuth } from '@sync-engine/api/sync-api/bearer-auth'
import { KnownSyncProvider } from '@sync-engine/api/sync-api/known-sync-provider'
import { SyncTaskPayloadSchema } from '@sync-engine/api/sync-api/sync-task-payload.schema'

export class RedisUnavailable extends Schema.TaggedError<RedisUnavailable>()(
    'RedisUnavailable',
    {},
    { httpApiStatus: 503 }
) {}

export class QueueUnavailable extends Schema.TaggedError<QueueUnavailable>()(
    'QueueUnavailable',
    {},
    { httpApiStatus: 503 }
) {}

const HealthGroup = HttpApiGroup.make('health').add(
    HttpApiEndpoint.get('health', '/health', {
        success: Schema.Struct({ status: Schema.Literal('ok') }),
        error: RedisUnavailable,
    }),
    HttpApiEndpoint.get('live', '/live', {
        success: Schema.Struct({ status: Schema.Literal('ok') }),
    })
)

// The contract order is 401, then 404, then 400. Middleware wraps params and payload decoding, and the middleware added
// last runs first: SyncApiAuth, then KnownSyncProvider (declares the 404), then decoding. The provider param stays a
// plain string because a failed param schema would answer 400.
const SyncsGroup = HttpApiGroup.make('syncs')
    .add(
        HttpApiEndpoint.post('enqueue', '/syncs/:provider', {
            params: { provider: Schema.String },
            payload: SyncTaskPayloadSchema,
            success: Schema.Struct({ jobId: Schema.String }).pipe(HttpApiSchema.status(202)),
            // A body that does not decode answers an empty 400 that OpenAPI would not list unless it is declared.
            error: [QueueUnavailable, HttpApiError.BadRequestNoContent],
        }).annotate(
            OpenApi.Description,
            `Enqueues a sync job. Providers: ${SYNC_PROVIDERS.join(', ')}.`
        )
    )
    .middleware(KnownSyncProvider)
    .middleware(SyncApiAuth)

export const SyncApi = HttpApi.make('SyncApi').add(HealthGroup).add(SyncsGroup)
