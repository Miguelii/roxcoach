import { buildServer } from '@sync-engine/build-server'
import { ApiEnv } from '@sync-engine/env'
import { createRedisConnection } from '@sync-engine/queues/redis-connection'
import { createSyncQueues } from '@sync-engine/queues/sync-queues'

const LISTEN_HOST = '::'

const connection = createRedisConnection(ApiEnv.REDIS_URL, { failFast: true })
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

let shuttingDown = false

const shutDown = async () => {
    if (shuttingDown) return
    shuttingDown = true
    try {
        await app.close()
        await Promise.all(Object.values(queues).map((queue) => queue.close()))
        await connection.quit()
    } catch (error) {
        app.log.error(error, 'Shutdown failed')
        process.exitCode = 1
    }
}

process.on('SIGTERM', shutDown)
process.on('SIGINT', shutDown)

await app.listen({ port: ApiEnv.PORT, host: LISTEN_HOST })
