import { Queue } from 'bullmq'
import { Effect, Layer } from 'effect'
import { HttpRouter, HttpServer } from 'effect/http'
import { Redis } from 'ioredis'
import { createSyncEngineHttpEnv } from '@roxcoach/env/presets/sync-engine-http.env'
import type { SyncTaskPayload } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { HttpConfig, httpConfigFromEnv } from '@sync-engine/config/http-config'
import { HttpRoutesLive } from '@sync-engine/http/http-live'
import { SyncQueues } from '@sync-engine/queues/sync-queues'
import { RedisPing } from '@sync-engine/redis/redis'

type BoardCredentialsEnv = { BULL_BOARD_USER?: string; BULL_BOARD_PASSWORD?: string }

type HttpRoutesHarness = {
    fetch: (path: string, authorization?: string) => Promise<Response>
    dispose: () => Promise<void>
}

export const BOARD_USER = 'board-admin'
export const BOARD_PASSWORD = 'board-password-0123456789'

const TOKEN = 'test-sync-api-token-with-32-chars-or-more'

export const basicAuthorization = (user: string, password: string) =>
    `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`

const createLazyBoardQueues = () => {
    const connection = new Redis({ lazyConnect: true, maxRetriesPerRequest: null })
    const queues = ['sync-lyfta', 'sync-zepp'].map(
        (name) => new Queue<SyncTaskPayload>(name, { connection })
    )
    const close = async () => {
        await Promise.all(queues.map((queue) => queue.close()))
        connection.disconnect()
    }
    return { queues, close }
}

export const startHttpRoutes = (boardEnv: BoardCredentialsEnv): HttpRoutesHarness => {
    const boardQueues = createLazyBoardQueues()
    const fakes = Layer.mergeAll(
        Layer.succeed(
            HttpConfig,
            httpConfigFromEnv(
                createSyncEngineHttpEnv({
                    REDIS_URL: 'redis://localhost:6379',
                    SYNC_API_TOKEN: TOKEN,
                    ...boardEnv,
                })
            )
        ),
        Layer.succeed(SyncQueues, {
            add: (_provider, _payload, jobId) => Effect.succeed({ jobId }),
            boardQueues: boardQueues.queues,
        }),
        Layer.succeed(RedisPing, { ping: Effect.void }),
        HttpServer.layerServices
    )
    const { handler, dispose } = HttpRouter.toWebHandler(
        HttpRoutesLive.pipe(Layer.provide(fakes)),
        { disableLogger: true }
    )
    return {
        fetch: (path, authorization) =>
            handler(
                new Request(new URL(path, 'http://localhost'), {
                    headers: authorization === undefined ? {} : { authorization },
                })
            ),
        dispose: async () => {
            await dispose()
            await boardQueues.close()
        },
    }
}
