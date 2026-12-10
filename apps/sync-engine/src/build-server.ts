import Fastify, { type FastifyError, type FastifyInstance } from 'fastify'
import type { SyncProvider } from '@roxcoach/bff/core/constants/sync.constants'
import type { SyncQueue } from '@sync-engine/queues/sync-queues'
import { registerHealthRoute, type RedisPing } from '@sync-engine/routes/health.route'
import {
    registerBullBoardRoute,
    type BullBoardSettings,
} from '@sync-engine/routes/bull-board.route'
import { registerEnqueueSyncRoute } from '@sync-engine/routes/enqueue-sync.route'

type ServerDependencies = {
    queues: Record<SyncProvider, SyncQueue>
    pingRedis: RedisPing
    token: string
    bullBoard?: BullBoardSettings
    logger?: boolean
}

const errorCodeForStatus = (statusCode: number): string => {
    if (statusCode === 401) return 'unauthorized'
    if (statusCode === 404) return 'not_found'
    if (statusCode < 500) return 'bad_request'
    return 'internal_error'
}

export const buildServer = (dependencies: ServerDependencies): FastifyInstance => {
    const app = Fastify({ logger: dependencies.logger ?? false })

    app.setErrorHandler((error: FastifyError, request, reply) => {
        const statusCode = error.statusCode ?? 500
        if (statusCode >= 500) request.log.error({ err: error }, 'Request failed')
        return reply.code(statusCode).send({ error: errorCodeForStatus(statusCode) })
    })
    app.setNotFoundHandler((_request, reply) => reply.code(404).send({ error: 'not_found' }))

    registerHealthRoute(app, dependencies.pingRedis)
    registerEnqueueSyncRoute(app, dependencies.queues, dependencies.token)
    if (dependencies.bullBoard) registerBullBoardRoute(app, dependencies.bullBoard)

    return app
}
