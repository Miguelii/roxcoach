import type { FastifyInstance } from 'fastify'
import { SYNC_PROVIDERS, type SyncProvider } from '@roxcoach/bff/core/constants/sync.constants'
import { syncJobId, syncTaskPayloadSchema } from '@roxcoach/bff/core/helpers/sync-state.helper'
import { matchesSecretDigest, secretDigest } from '@sync-engine/auth/secret-digest'
import { SYNC_JOB_NAME, type SyncQueue } from '@sync-engine/queues/sync-queues'

type EnqueueSyncRoute = { Params: { provider: string } }

const toSyncProvider = (value: string): SyncProvider | null =>
    SYNC_PROVIDERS.find((provider) => provider === value) ?? null

export const registerEnqueueSyncRoute = (
    app: FastifyInstance,
    queues: Record<SyncProvider, SyncQueue>,
    token: string
) => {
    const expectedAuthorizationDigest = secretDigest(`Bearer ${token}`)

    app.post<EnqueueSyncRoute>(
        '/syncs/:provider',
        {
            onRequest: async (request, reply) => {
                const authorization = request.headers.authorization ?? ''
                if (!matchesSecretDigest(authorization, expectedAuthorizationDigest)) {
                    return reply.code(401).send({ error: 'unauthorized' })
                }
            },
        },
        async (request, reply) => {
            const provider = toSyncProvider(request.params.provider)
            if (provider === null) return reply.code(404).send({ error: 'unknown_provider' })

            const parsed = syncTaskPayloadSchema.safeParse(request.body)
            if (!parsed.success) return reply.code(400).send({ error: 'invalid_body' })

            const jobId = syncJobId(provider, parsed.data)
            try {
                const job = await queues[provider].add(SYNC_JOB_NAME, parsed.data, { jobId })
                return reply.code(202).send({ jobId: job.id ?? jobId })
            } catch (error) {
                request.log.error({ err: error, provider }, 'Could not add the sync job')
                return reply.code(503).send({ error: 'queue_unavailable' })
            }
        }
    )
}
