import { Context, Effect, Layer, Schema } from 'effect'
import { HttpRouter } from 'effect/http'
import { HttpApiMiddleware } from 'effect/http-api'
import { SYNC_PROVIDERS, type SyncProvider } from '@roxcoach/bff/core/constants/sync.constants'

class UnknownProvider extends Schema.TaggedError<UnknownProvider>()(
    'UnknownProvider',
    { provider: Schema.String },
    { httpApiStatus: 404 }
) {}

export class RequestedSyncProvider extends Context.Service<RequestedSyncProvider, SyncProvider>()(
    'sync-engine/RequestedSyncProvider'
) {}

export class KnownSyncProvider extends HttpApiMiddleware.Service<
    KnownSyncProvider,
    { provides: RequestedSyncProvider }
>()('sync-engine/KnownSyncProvider', { error: UnknownProvider }) {}

const findSyncProvider = (value: string | undefined): SyncProvider | undefined =>
    SYNC_PROVIDERS.find((provider) => provider === value)

export const KnownSyncProviderLive = Layer.succeed(KnownSyncProvider, (httpEffect) =>
    Effect.gen(function* () {
        const route = yield* HttpRouter.RouteContext
        const provider = findSyncProvider(route.params.provider)
        if (provider === undefined) {
            return yield* new UnknownProvider({ provider: route.params.provider ?? '' })
        }
        return yield* Effect.provideService(httpEffect, RequestedSyncProvider, provider)
    })
)
