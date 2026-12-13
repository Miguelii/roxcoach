import { Context, Data, Effect, Layer, Redacted } from 'effect'
import { createSyncWorkerControlEnv } from '@roxcoach/env/sync-worker-control.env'

export class FlyMachineRequestError extends Data.TaggedError('FlyMachineRequestError')<{
    readonly operation: 'start' | 'stop'
    readonly cause: unknown
}> {}

type FlyMachineConfig =
    | { readonly enabled: false; readonly idleTimeoutMs: number }
    | {
          readonly enabled: true
          readonly appName: string
          readonly machineId: string
          readonly apiToken: Redacted.Redacted<string>
          readonly idleTimeoutMs: number
      }

type FlyMachineClientOptions = {
    readonly fetch: typeof fetch
    readonly requestTimeoutMs: number
}

export class FlyMachines extends Context.Service<
    FlyMachines,
    {
        readonly enabled: boolean
        readonly idleTimeoutMs: number
        readonly startWorker: Effect.Effect<void, FlyMachineRequestError>
        readonly stopWorker: Effect.Effect<void, FlyMachineRequestError>
    }
>()('sync-engine/FlyMachines') {}

const FLY_MACHINES_API_URL = 'https://api.machines.dev/v1'
const FLY_MACHINE_REQUEST_TIMEOUT_MS = 3000

export const flyMachinesFromConfig = (
    config: FlyMachineConfig,
    options?: FlyMachineClientOptions
): FlyMachines['Service'] => {
    const fetch = options?.fetch ?? globalThis.fetch
    const requestTimeoutMs = options?.requestTimeoutMs ?? FLY_MACHINE_REQUEST_TIMEOUT_MS
    const request = (operation: 'start' | 'stop'): Effect.Effect<void, FlyMachineRequestError> => {
        if (!config.enabled) return Effect.void

        const url = `${FLY_MACHINES_API_URL}/apps/${encodeURIComponent(config.appName)}/machines/${encodeURIComponent(config.machineId)}/${operation}`

        return Effect.tryPromise({
            try: async () => {
                const response = await fetch(url, {
                    method: 'POST',
                    headers: {
                        authorization: `Bearer ${Redacted.value(config.apiToken)}`,
                    },
                    signal: AbortSignal.timeout(requestTimeoutMs),
                })
                if (!response.ok) {
                    throw new Error(`Fly Machines API returned status ${response.status}.`)
                }
            },
            catch: (cause) => new FlyMachineRequestError({ operation, cause }),
        })
    }

    return {
        enabled: config.enabled,
        idleTimeoutMs: config.idleTimeoutMs,
        startWorker: request('start'),
        stopWorker: request('stop'),
    }
}

export const FlyMachinesLive = Layer.sync(FlyMachines, () => {
    const env = createSyncWorkerControlEnv(process.env)
    const idleTimeoutMs = env.SYNC_WORKER_IDLE_TIMEOUT_S * 1000
    if (env.SYNC_WORKER_MODE === 'always-on') {
        return flyMachinesFromConfig({ enabled: false, idleTimeoutMs })
    }

    const { FLY_APP_NAME, FLY_API_TOKEN, SYNC_WORKER_MACHINE_ID } = env
    if (!FLY_APP_NAME || !FLY_API_TOKEN || !SYNC_WORKER_MACHINE_ID) {
        throw new Error('On-demand sync worker machine configuration is incomplete.')
    }

    return flyMachinesFromConfig({
        enabled: true,
        appName: FLY_APP_NAME,
        machineId: SYNC_WORKER_MACHINE_ID,
        apiToken: Redacted.make(FLY_API_TOKEN),
        idleTimeoutMs,
    })
})
