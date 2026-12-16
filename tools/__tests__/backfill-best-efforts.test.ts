import { afterEach, describe, expect, it, vi } from 'vitest'
import { backfillAthletes, runBackfillBestEfforts } from '../backfill-best-efforts'

afterEach(() => {
    process.exitCode = 0
    vi.restoreAllMocks()
})

describe('runBackfillBestEfforts', () => {
    it('prints the usage line and fails on an invalid user id', async () => {
        const log = vi.spyOn(console, 'log').mockImplementation(vi.fn())
        await runBackfillBestEfforts('not-a-uuid')

        expect(log).toHaveBeenCalledWith(
            'Usage: backfill-best-efforts.ts <user_id | --all> (an athlete user id, a uuid, or every athlete)'
        )
        expect(process.exitCode).toBe(1)
    })
})

describe('backfillAthletes', () => {
    const summary = { updated: 2, skipped: 0, failed: 0, failures: [] }

    it('runs every athlete and prints each one', async () => {
        const log = vi.spyOn(console, 'log').mockImplementation(vi.fn())
        const backfill = vi.fn().mockResolvedValue(summary)

        const failed = await backfillAthletes(['u1', 'u2'], backfill)

        expect(failed).toBe(false)
        expect(backfill.mock.calls).toEqual([['u1'], ['u2']])
        expect(log.mock.calls.flat()).toEqual([
            'user u1',
            'updated: 2, skipped: 0, failed: 0',
            'user u2',
            'updated: 2, skipped: 0, failed: 0',
        ])
    })

    it('carries on after an athlete that fails and reports the failure', async () => {
        const log = vi.spyOn(console, 'log').mockImplementation(vi.fn())
        const backfill = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(summary)

        const failed = await backfillAthletes(['u1', 'u2'], backfill)

        expect(failed).toBe(true)
        expect(backfill).toHaveBeenCalledTimes(2)
        expect(log).toHaveBeenCalledWith('failed: could not read the runs of this user')
    })
})
