// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { persistLog } from '@roxcoach/bff/lib/server-logger'

describe('persistLog', () => {
    beforeEach(() => {
        vi.spyOn(console, 'error').mockImplementation(() => {})
    })

    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('prints through persistLog and resolves without a database outside production', async () => {
        await expect(
            persistLog({ level: 'error', prefix: 'task', message: 'failed', metadata: { n: 1 } })
        ).resolves.toBeUndefined()

        expect(console.error).toHaveBeenCalledWith('[task] failed', expect.anything())
    })
})
