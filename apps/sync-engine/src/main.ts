import { createServer } from 'node:http'
import { NodeHttpServer, NodeRuntime } from '@effect/platform-node'
import { Effect, Layer } from 'effect'
import { HttpRouter } from 'effect/http'
import { HttpConfig, HttpConfigLive } from '@sync-engine/config/http-config'
import { HttpRoutesLive } from '@sync-engine/http/http-live'
import { SyncQueuesLive } from '@sync-engine/queues/sync-queues'
import { RedisPingLive, redisConnectionLayer } from '@sync-engine/redis/redis'

const LISTEN_HOST = '::'

const HttpLive = Layer.unwrap(
    Effect.gen(function* () {
        const config = yield* HttpConfig
        return HttpRouter.serve(HttpRoutesLive).pipe(
            Layer.provide(Layer.mergeAll(RedisPingLive, SyncQueuesLive)),
            Layer.provide(redisConnectionLayer(config.redisUrl, true)),
            Layer.provide(
                NodeHttpServer.layer(createServer, { port: config.port, host: LISTEN_HOST })
            )
        )
    })
).pipe(Layer.provide(HttpConfigLive))

NodeRuntime.runMain(Layer.launch(HttpLive))
