// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { Effect } from 'effect'
import { corosAvailable } from '@roxcoach/bff/modules/coros/services/coros-availability.service'

describe('corosAvailable', () => {
    it.each([true, false])('follows the flag when it serves %s', async (served) => {
        expect(await Effect.runPromise(corosAvailable(async () => served))).toBe(served)
    })

    it('stays off when the flag cannot be evaluated', async () => {
        const failing = () => Promise.reject(new Error('offline'))

        expect(await Effect.runPromise(corosAvailable(failing))).toBe(false)
    })
})
