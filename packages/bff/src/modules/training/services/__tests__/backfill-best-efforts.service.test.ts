import { describe, expect, it } from 'vitest'
import { Effect } from 'effect'
import { makeFakeDb, ok } from '@roxcoach/bff/lib/fake-bd'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { buildBestEfforts } from '@roxcoach/bff/modules/training/helpers/build-best-efforts.helper'
import { backfillBestEfforts } from '@roxcoach/bff/modules/training/services/backfill-best-efforts.service'
import type { Track } from '@roxcoach/bff/modules/training/types/progress'

const USER_ID = 'user-1'
const TRACK: Track = { v: 1, step_s: 5, points: [[0, 0, 38.7, -9.1, 150, 2.5]] }
const rows = (ids: string[]) => ok(ids.map((id) => ({ id, track: TRACK })))
const ids = (count: number, from = 0) =>
    Array.from({ length: count }, (_, index) => `a${String(from + index).padStart(3, '0')}`)

describe('backfillBestEfforts', () => {
    it('walks pages of 20 and 1 rows and updates all 21', async () => {
        const first = ids(20)
        const second = ids(1, 20)
        const queue = [rows(first), ...first.map(() => ok()), rows(second), ok(), rows([])]
        const { chains, supabase } = makeFakeDb(queue)
        const result = await Effect.runPromise(backfillBestEfforts(supabase, USER_ID))

        expect(result).toEqual({ updated: 21, skipped: 0, failed: 0, failures: [] })
        expect(chains[0]?.gt).not.toHaveBeenCalled()
        expect(chains[21]?.gt).toHaveBeenCalledWith('id', 'a019')
        expect(chains[1]?.update).toHaveBeenCalledWith({
            best_efforts: buildBestEfforts(TRACK, 'run'),
        })
    })

    it('fills the runs, then the rides with the ride distances', async () => {
        const ride: Track = {
            v: 1,
            step_s: 5,
            points: Array.from({ length: 502 }, (_, k) => [k * 5, k * 40, 38.7, -9.1, null, 8]),
        }
        const { chains, supabase } = makeFakeDb([
            rows(['r1']),
            ok(),
            // SAFETY: the fake only carries rows through; a jsonb column is not a flat FakeRow value.
            ok([{ id: 'b1', track: ride }] as never),
            ok(),
        ])
        const result = await Effect.runPromise(backfillBestEfforts(supabase, USER_ID))

        expect(result.updated).toBe(2)
        expect(chains[0]?.eq).toHaveBeenCalledWith('category', 'run')
        expect(chains[2]?.eq).toHaveBeenCalledWith('category', 'ride')
        expect(chains[2]?.gt).not.toHaveBeenCalled()
        expect(chains[3]?.update).toHaveBeenCalledWith({
            best_efforts: { v: 1, efforts: { '20k': { time_s: 2500, start_s: 0 } } },
        })
    })

    it('counts a failing update with its id and code and continues', async () => {
        const { supabase } = makeFakeDb([
            rows(['a1', 'a2']),
            { error: { code: '42501', message: 'denied' } },
            ok(),
            rows([]),
        ])
        const result = await Effect.runPromise(backfillBestEfforts(supabase, USER_ID))

        expect(result).toEqual({
            updated: 1,
            skipped: 0,
            failed: 1,
            failures: [{ activityId: 'a1', errorCode: ErrorCode.TRAINING_BEST_EFFORTS_UPDATE_ERR }],
        })
    })

    it('skips a row whose track is unreadable', async () => {
        const { supabase } = makeFakeDb([ok([{ id: 'a1', track: { broken: true } }]), rows([])])
        const result = await Effect.runPromise(backfillBestEfforts(supabase, USER_ID))

        expect(result).toEqual({ updated: 0, skipped: 1, failed: 0, failures: [] })
    })

    it('returns zeros when no row is left', async () => {
        const { supabase } = makeFakeDb([ok([]), ok([])])
        const result = await Effect.runPromise(backfillBestEfforts(supabase, USER_ID))

        expect(result).toEqual({ updated: 0, skipped: 0, failed: 0, failures: [] })
    })
})
