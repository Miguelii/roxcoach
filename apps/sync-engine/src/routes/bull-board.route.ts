import { createBullBoard } from '@bull-board/api'
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter'
import { FastifyAdapter } from '@bull-board/fastify'
import fastifyBasicAuth from '@fastify/basic-auth'
import type { Queue } from 'bullmq'
import type { FastifyInstance } from 'fastify'
import { matchesSecretDigest, secretDigest } from '@sync-engine/auth/secret-digest'

export type BullBoardSettings = { queues: Queue[]; user: string; password: string }

const BULL_BOARD_PATH = '/admin/queues'

export const registerBullBoardRoute = (app: FastifyInstance, settings: BullBoardSettings) => {
    const userDigest = secretDigest(settings.user)
    const passwordDigest = secretDigest(settings.password)
    const serverAdapter = new FastifyAdapter()
    serverAdapter.setBasePath(BULL_BOARD_PATH)
    createBullBoard({
        queues: settings.queues.map((queue) => new BullMQAdapter(queue)),
        serverAdapter,
    })

    app.register(async (board) => {
        await board.register(fastifyBasicAuth, {
            authenticate: { realm: 'Bull Board' },
            validate: async (user, password) => {
                const userMatches = matchesSecretDigest(user, userDigest)
                const passwordMatches = matchesSecretDigest(password, passwordDigest)
                if (!userMatches || !passwordMatches) return new Error('unauthorized')
            },
        })
        // The board plugin's own error handler would answer a failed login with a 500-style body.
        board.addHook('onRequest', (request, reply, done) => {
            board.basicAuth(request, reply, (error?: Error) => {
                if (error) {
                    reply.code(401).send({ error: 'unauthorized' })
                    return
                }
                done()
            })
        })
        await board.register(serverAdapter.registerPlugin(), { prefix: BULL_BOARD_PATH })
    })
}
