import type { FastifyInstance } from 'fastify'

export type RedisPing = () => Promise<string>

export const registerHealthRoute = (app: FastifyInstance, pingRedis: RedisPing) => {
    app.get('/health', async (request, reply) => {
        try {
            await pingRedis()
            return reply.code(200).send({ status: 'ok' })
        } catch (error) {
            request.log.warn({ err: error }, 'Redis did not answer the health ping')
            return reply.code(503).send({ error: 'redis_unavailable' })
        }
    })
}
