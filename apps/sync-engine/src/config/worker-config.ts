import { Context, Layer, Redacted } from 'effect'
import { SyncEngineWorkerEnv } from '@roxcoach/env/presets/sync-engine-worker.env'

export class WorkerConfig extends Context.Service<
    WorkerConfig,
    { readonly redisUrl: Redacted.Redacted<string> }
>()('sync-engine/WorkerConfig') {}

export const WorkerConfigLive = Layer.sync(WorkerConfig, () => ({
    redisUrl: Redacted.make(SyncEngineWorkerEnv.REDIS_URL),
}))
