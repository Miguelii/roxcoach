// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createSyncWorkerControlEnv } from '@roxcoach/env/sync-worker-control.env'

describe('createSyncWorkerControlEnv', () => {
    it('defaults to always-on workers with a two-minute idle timeout', () => {
        const env = createSyncWorkerControlEnv({})

        expect(env.SYNC_WORKER_MODE).toBe('always-on')
        expect(env.SYNC_WORKER_IDLE_TIMEOUT_S).toBe(120)
    })

    it('validates Fly machine credentials in on-demand mode', () => {
        expect(() =>
            createSyncWorkerControlEnv({
                SYNC_WORKER_MODE: 'on-demand',
                FLY_API_TOKEN: 'fly-token',
                FLY_APP_NAME: 'roxcoach',
            })
        ).toThrow('SYNC_WORKER_MACHINE_ID')
    })

    it('reads the on-demand configuration', () => {
        const env = createSyncWorkerControlEnv({
            SYNC_WORKER_MODE: 'on-demand',
            SYNC_WORKER_MACHINE_ID: 'machine-123',
            SYNC_WORKER_IDLE_TIMEOUT_S: '180',
            FLY_API_TOKEN: 'fly-token',
            FLY_APP_NAME: 'roxcoach',
        })

        expect(env.SYNC_WORKER_MODE).toBe('on-demand')
        expect(env.SYNC_WORKER_MACHINE_ID).toBe('machine-123')
        expect(env.SYNC_WORKER_IDLE_TIMEOUT_S).toBe(180)
    })
})
