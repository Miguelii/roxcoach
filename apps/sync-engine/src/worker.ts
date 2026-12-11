import { NodeRuntime } from '@effect/platform-node'
import { Effect, Layer } from 'effect'
import { WorkerConfig, WorkerConfigLive } from '@sync-engine/worker/worker-config'
import { composeSyncWorkers, SyncWorkerFactoryLive } from '@sync-engine/worker/sync-workers'
import { redisConnectionLayer } from '@sync-engine/shared/redis'

const WorkersLive = Layer.unwrap(
    Effect.gen(function* () {
        const config = yield* WorkerConfig
        return composeSyncWorkers(
            SyncWorkerFactoryLive,
            redisConnectionLayer(config.redisUrl, false)
        )
    })
).pipe(Layer.provide(WorkerConfigLive))

NodeRuntime.runMain(Layer.launch(WorkersLive))
