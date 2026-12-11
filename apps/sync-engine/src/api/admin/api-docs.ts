import { Effect, Layer, Option } from 'effect'
import { HttpRouter, HttpServerResponse } from 'effect/http'
import { HttpApiScalar, OpenApi } from 'effect/http-api'
import { type BullBoardCredentials, HttpConfig } from '@sync-engine/api/http-config'
import { basicAuthMiddleware } from '@sync-engine/api/admin/basic-auth'
import { SyncApi } from '@sync-engine/api/sync-api/sync-api'

const API_DOCS_PATH = '/docs'

const OpenApiDocumentRoute = HttpRouter.add(
    'GET',
    `${API_DOCS_PATH}/openapi.json`,
    Effect.sync(() => HttpServerResponse.jsonUnsafe(OpenApi.fromApi(SyncApi)))
)

const apiDocsRoutes = (credentials: BullBoardCredentials) =>
    Layer.mergeAll(
        HttpApiScalar.layer(SyncApi, { path: API_DOCS_PATH }),
        OpenApiDocumentRoute
    ).pipe(Layer.provide(basicAuthMiddleware(credentials)))

export const ApiDocsLive = Layer.unwrap(
    Effect.gen(function* () {
        const config = yield* HttpConfig
        return Option.match(config.bullBoard, {
            onNone: () => Layer.empty,
            onSome: apiDocsRoutes,
        })
    })
)
