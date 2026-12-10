import { Redis } from 'ioredis'
import { buildServer } from '@api/build-server'
import { ApiEnv } from '@api/env'
import { createSyncQueues } from '@api/queues/sync-queues'

const LISTEN_HOST = '::'

const connection = new Redis(ApiEnv.REDIS_URL, {
    maxRetriesPerRequest: null,
    // Fail fast while Redis is down so an enqueue answers 503 instead of waiting.
    enableOfflineQueue: false,
})
const queues = createSyncQueues(connection)
const bullBoard =
    ApiEnv.BULL_BOARD_USER && ApiEnv.BULL_BOARD_PASSWORD
        ? {
              queues: Object.values(queues),
              user: ApiEnv.BULL_BOARD_USER,
              password: ApiEnv.BULL_BOARD_PASSWORD,
          }
        : undefined

const app = buildServer({
    queues,
    pingRedis: () => connection.ping(),
    token: ApiEnv.SYNC_API_TOKEN,
    bullBoard,
    logger: true,
})

const shutDown = async () => {
    await app.close()
    await Promise.all(Object.values(queues).map((queue) => queue.close()))
    await connection.quit()
}

process.once('SIGTERM', shutDown)
process.once('SIGINT', shutDown)

await app.listen({ port: ApiEnv.PORT, host: LISTEN_HOST })
