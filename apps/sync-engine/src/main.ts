import { createServer } from 'node:http'
import { NodeHttpServer, NodeRuntime } from '@effect/platform-node'
import { Effect, Layer } from 'effect'
import { HttpRouter } from 'effect/http'
import { HttpConfig, HttpConfigLive } from '@sync-engine/api/http-config'
import { HttpRoutesLive } from '@sync-engine/api/routes'
import { SyncQueuesLive } from '@sync-engine/api/sync-queues'
import { FlyMachinesLive } from '@sync-engine/shared/fly-machines'
import { RedisPingLive, redisConnectionLayer } from '@sync-engine/shared/redis'
import { WorkerMachineLockLive } from '@sync-engine/shared/worker-machine-lock'

const LISTEN_HOST = '::'

const HttpLive = Layer.unwrap(
    Effect.gen(function* () {
        const config = yield* HttpConfig
        return HttpRouter.serve(HttpRoutesLive).pipe(
            Layer.provide(
                Layer.mergeAll(
                    RedisPingLive,
                    SyncQueuesLive.pipe(
                        Layer.provide(Layer.mergeAll(FlyMachinesLive, WorkerMachineLockLive))
                    )
                )
            ),
            Layer.provide(redisConnectionLayer(config.redisUrl, true)),
            Layer.provide(
                NodeHttpServer.layer(createServer, { port: config.port, host: LISTEN_HOST })
            )
        )
    })
).pipe(Layer.provide(HttpConfigLive))

NodeRuntime.runMain(Layer.launch(HttpLive))
