// @vitest-environment node
import { Effect, Redacted } from 'effect'
import { describe, expect, it } from 'vitest'
import { flyMachinesFromConfig } from '@sync-engine/shared/fly-machines'

const config = {
    enabled: true as const,
    appName: 'roxcoach',
    machineId: 'machine-123',
    apiToken: Redacted.make('fly-secret-token'),
    idleTimeoutMs: 120_000,
}

describe('flyMachinesFromConfig', () => {
    it('starts and stops the configured worker machine with bearer auth', async () => {
        const requests: Array<{ url: string; init: RequestInit | undefined }> = []
        const client = flyMachinesFromConfig(config, {
            fetch: async (input, init) => {
                requests.push({ url: String(input), init })
                return new Response(null, { status: 200 })
            },
            requestTimeoutMs: 1000,
        })

        await Effect.runPromise(client.startWorker)
        await Effect.runPromise(client.stopWorker)

        expect(requests.map(({ url }) => url)).toEqual([
            'https://api.machines.dev/v1/apps/roxcoach/machines/machine-123/start',
            'https://api.machines.dev/v1/apps/roxcoach/machines/machine-123/stop',
        ])
        expect(requests[0]?.init?.headers).toEqual({ authorization: 'Bearer fly-secret-token' })
        expect(requests[1]?.init?.method).toBe('POST')
    })

    it('fails explicitly when the Fly Machines API rejects a request', async () => {
        const client = flyMachinesFromConfig(config, {
            fetch: async () => new Response(null, { status: 403 }),
            requestTimeoutMs: 1000,
        })

        const exit = await Effect.runPromiseExit(client.startWorker)

        expect(exit.toString()).toContain('FlyMachineRequestError')
        expect(exit.toString()).toContain('status 403')
        expect(exit.toString()).not.toContain('fly-secret-token')
    })
})
