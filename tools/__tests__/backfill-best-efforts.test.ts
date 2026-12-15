import { afterEach, describe, expect, it, vi } from 'vitest'
import { runBackfillBestEfforts } from '../backfill-best-efforts'

afterEach(() => {
    process.exitCode = 0
    vi.restoreAllMocks()
})

describe('runBackfillBestEfforts', () => {
    it('prints the usage line and fails on an invalid user id', async () => {
        const log = vi.spyOn(console, 'log').mockImplementation(vi.fn())
        await runBackfillBestEfforts('not-a-uuid')

        expect(log).toHaveBeenCalledWith(
            'Usage: backfill-best-efforts.ts <user_id> (the athlete user id, a uuid)'
        )
        expect(process.exitCode).toBe(1)
    })
})
