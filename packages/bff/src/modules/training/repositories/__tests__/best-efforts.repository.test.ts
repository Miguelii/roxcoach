import { describe, expect, it } from 'vitest'
import { Effect } from 'effect'
import { failureTag } from '@roxcoach/bff/lib/tests-utils'
import { makeFakeDb, ok } from '@roxcoach/bff/lib/fake-bd'
import { RACE_DISTANCE_CATALOG_VERSION } from '@roxcoach/bff/core/constants/race-distances.constants'
import {
    selectBestEffortTargets,
    updateBestEfforts,
} from '@roxcoach/bff/modules/training/repositories/activities.repository'
import type { BestEfforts, Track } from '@roxcoach/bff/modules/training/types/progress'

const USER_ID = 'user-1'
const TRACK: Track = { v: 1, step_s: 5, points: [[0, 0, 38.7, -9.1, 150, 2.5]] }
const BEST_EFFORTS: BestEfforts = { v: 1, efforts: { '5k': { time_s: 1200, start_s: 30 } } }

describe('selectBestEffortTargets', () => {
    it('filters runs with a track and stale best efforts, ordered by id, without a cursor', async () => {
        const { chains, supabase } = makeFakeDb([ok([{ id: 'a1', track: TRACK }])])
        const result = await Effect.runPromise(selectBestEffortTargets(supabase, USER_ID, null, 20))

        expect(result).toEqual([{ activityId: 'a1', track: TRACK }])
        const chain = chains[0]
        expect(chain?.eq).toHaveBeenCalledWith('user_id', USER_ID)
        expect(chain?.eq).toHaveBeenCalledWith('category', 'run')
        expect(chain?.is).toHaveBeenCalledWith('deleted_at', null)
        expect(chain?.not).toHaveBeenCalledWith('track', 'is', null)
        expect(chain?.or).toHaveBeenCalledWith(
            `best_efforts.is.null,best_efforts->>v.neq.${RACE_DISTANCE_CATALOG_VERSION}`
        )
        expect(chain?.order).toHaveBeenCalledWith('id', { ascending: true })
        expect(chain?.limit).toHaveBeenCalledWith(20)
        expect(chain?.gt).not.toHaveBeenCalled()
    })

    it('adds the cursor after the first page', async () => {
        const { chains, supabase } = makeFakeDb([ok([])])
        await Effect.runPromise(selectBestEffortTargets(supabase, USER_ID, 'a9', 20))

        expect(chains[0]?.gt).toHaveBeenCalledWith('id', 'a9')
    })

    it('returns a null track for an unreadable one', async () => {
        const { supabase } = makeFakeDb([ok([{ id: 'a1', track: { broken: true } }])])
        const result = await Effect.runPromise(selectBestEffortTargets(supabase, USER_ID, null, 20))

        expect(result).toEqual([{ activityId: 'a1', track: null }])
    })

    it('fails with the select code on a returned error', async () => {
        const { supabase } = makeFakeDb([{ error: { code: '42P01', message: 'boom' } }])
        const tag = failureTag(
            await Effect.runPromiseExit(selectBestEffortTargets(supabase, USER_ID, null, 20))
        )

        expect(tag).toBe('ActivityQueryError')
    })

    it('fails when the query rejects', async () => {
        const { supabase } = makeFakeDb([new Error('network')])
        const tag = failureTag(
            await Effect.runPromiseExit(selectBestEffortTargets(supabase, USER_ID, null, 20))
        )

        expect(tag).toBe('ActivityQueryError')
    })
})

describe('updateBestEfforts', () => {
    it('writes only best_efforts for the user row', async () => {
        const { chains, supabase } = makeFakeDb([ok()])
        await Effect.runPromise(updateBestEfforts(supabase, USER_ID, 'a1', BEST_EFFORTS))

        expect(chains[0]?.update).toHaveBeenCalledWith({ best_efforts: BEST_EFFORTS })
        expect(chains[0]?.eq).toHaveBeenCalledWith('id', 'a1')
        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', USER_ID)
    })

    it('fails on a returned error and on a rejection', async () => {
        const returned = makeFakeDb([{ error: { code: '42501', message: 'denied' } }])
        const rejected = makeFakeDb([new Error('network')])

        expect(
            failureTag(
                await Effect.runPromiseExit(
                    updateBestEfforts(returned.supabase, USER_ID, 'a1', BEST_EFFORTS)
                )
            )
        ).toBe('ActivityWriteError')
        expect(
            failureTag(
                await Effect.runPromiseExit(
                    updateBestEfforts(rejected.supabase, USER_ID, 'a1', BEST_EFFORTS)
                )
            )
        ).toBe('ActivityWriteError')
    })
})
