import { NodeRuntime } from '@effect/platform-node'
import { Effect, Layer } from 'effect'
import { WorkerConfig, WorkerConfigLive } from '@sync-engine/worker/worker-config'
import { composeSyncWorkers, SyncWorkerFactoryLive } from '@sync-engine/worker/sync-workers'
import { FlyMachinesLive } from '@sync-engine/shared/fly-machines'
import { redisConnectionLayer } from '@sync-engine/shared/redis'
import { WorkerMachineLockLive } from '@sync-engine/shared/worker-machine-lock'

const WorkersLive = Layer.unwrap(
    Effect.gen(function* () {
        const config = yield* WorkerConfig
        return composeSyncWorkers(
            SyncWorkerFactoryLive,
            redisConnectionLayer(config.redisUrl, false),
            FlyMachinesLive,
            WorkerMachineLockLive
        )
    })
).pipe(Layer.provide(WorkerConfigLive))

NodeRuntime.runMain(Layer.launch(WorkersLive))
