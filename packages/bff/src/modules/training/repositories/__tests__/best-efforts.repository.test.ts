import { describe, expect, it } from 'vitest'
import { Effect } from 'effect'
import { failureTag } from '@roxcoach/bff/lib/tests-utils'
import { makeFakeDb, ok } from '@roxcoach/bff/lib/fake-bd'
import { BEST_EFFORTS as CATALOG } from '@roxcoach/bff/core/constants/best-efforts.constants'
import {
    selectBestEffortActivities,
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
        const result = await Effect.runPromise(
            selectBestEffortTargets(supabase, USER_ID, 'run', null, 20)
        )

        expect(result).toEqual([{ activityId: 'a1', track: TRACK }])
        const chain = chains[0]
        expect(chain?.eq).toHaveBeenCalledWith('user_id', USER_ID)
        expect(chain?.eq).toHaveBeenCalledWith('category', 'run')
        expect(chain?.is).toHaveBeenCalledWith('deleted_at', null)
        expect(chain?.not).toHaveBeenCalledWith('track', 'is', null)
        expect(chain?.or).toHaveBeenCalledWith(
            `best_efforts.is.null,best_efforts->>v.neq.${CATALOG.run.version}`
        )
        expect(chain?.order).toHaveBeenCalledWith('id', { ascending: true })
        expect(chain?.limit).toHaveBeenCalledWith(20)
        expect(chain?.gt).not.toHaveBeenCalled()
    })

    it('reads the rides for a ride', async () => {
        const { chains, supabase } = makeFakeDb([ok([])])
        await Effect.runPromise(selectBestEffortTargets(supabase, USER_ID, 'ride', null, 20))

        expect(chains[0]?.eq).toHaveBeenCalledWith('category', 'ride')
        expect(chains[0]?.or).toHaveBeenCalledWith(
            `best_efforts.is.null,best_efforts->>v.neq.${CATALOG.ride.version}`
        )
    })

    it('adds the cursor after the first page', async () => {
        const { chains, supabase } = makeFakeDb([ok([])])
        await Effect.runPromise(selectBestEffortTargets(supabase, USER_ID, 'run', 'a9', 20))

        expect(chains[0]?.gt).toHaveBeenCalledWith('id', 'a9')
    })

    it('returns a null track for an unreadable one', async () => {
        const { supabase } = makeFakeDb([ok([{ id: 'a1', track: { broken: true } }])])
        const result = await Effect.runPromise(
            selectBestEffortTargets(supabase, USER_ID, 'run', null, 20)
        )

        expect(result).toEqual([{ activityId: 'a1', track: null }])
    })

    it('fails with a query error on a row that does not match the schema', async () => {
        const { supabase } = makeFakeDb([ok([{ track: TRACK }])])
        const tag = failureTag(
            await Effect.runPromiseExit(selectBestEffortTargets(supabase, USER_ID, 'run', null, 20))
        )

        expect(tag).toBe('ActivityQueryError')
    })

    it('fails with the select code on a returned error', async () => {
        const { supabase } = makeFakeDb([{ error: { code: '42P01', message: 'boom' } }])
        const tag = failureTag(
            await Effect.runPromiseExit(selectBestEffortTargets(supabase, USER_ID, 'run', null, 20))
        )

        expect(tag).toBe('ActivityQueryError')
    })

    it('fails when the query rejects', async () => {
        const { supabase } = makeFakeDb([new Error('network')])
        const tag = failureTag(
            await Effect.runPromiseExit(selectBestEffortTargets(supabase, USER_ID, 'run', null, 20))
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

const row = (id: string, bestEfforts: BestEfforts | { v: string } = BEST_EFFORTS) => ({
    id,
    local_date: '2026-10-01',
    distance_m: 5000,
    best_efforts: bestEfforts,
})

describe('selectBestEffortActivities', () => {
    it('filters by user, run, live and non-null, without the track', async () => {
        const { chains, supabase } = makeFakeDb([ok([row('a1')])])
        const result = await Effect.runPromise(selectBestEffortActivities(supabase, USER_ID, 'run'))

        expect(result).toEqual([
            {
                activityId: 'a1',
                localDate: '2026-10-01',
                distanceM: 5000,
                bestEfforts: BEST_EFFORTS,
            },
        ])
        const chain = chains[0]
        expect(chain?.eq).toHaveBeenCalledWith('user_id', USER_ID)
        expect(chain?.eq).toHaveBeenCalledWith('category', 'run')
        expect(chain?.is).toHaveBeenCalledWith('deleted_at', null)
        expect(chain?.not).toHaveBeenCalledWith('best_efforts', 'is', null)
        expect(chain?.order).toHaveBeenNthCalledWith(1, 'started_at', { ascending: true })
        expect(chain?.order).toHaveBeenNthCalledWith(2, 'id', { ascending: true })
        expect(chain?.range).toHaveBeenCalledWith(0, 499)
        expect(chain?.select).toHaveBeenCalledWith(expect.not.stringContaining('track'))
        expect(chain?.select).toHaveBeenCalledWith(expect.stringContaining('best_efforts'))
    })

    it('reads the rides for a ride', async () => {
        const { chains, supabase } = makeFakeDb([ok([])])
        await Effect.runPromise(selectBestEffortActivities(supabase, USER_ID, 'ride'))

        expect(chains[0]?.eq).toHaveBeenCalledWith('category', 'ride')
        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', USER_ID)
    })

    it('reads every page: 500 then 3 rows are 503 runs from two queries', async () => {
        const full = Array.from({ length: 500 }, (_, i) => row(`a${i}`))
        const rest = Array.from({ length: 3 }, (_, i) => row(`b${i}`))
        const { chains, supabase } = makeFakeDb([ok(full), ok(rest)])
        const result = await Effect.runPromise(selectBestEffortActivities(supabase, USER_ID, 'run'))

        expect(result).toHaveLength(503)
        expect(chains).toHaveLength(2)
        expect(chains[1]?.range).toHaveBeenCalledWith(500, 999)
    })

    it('skips a corrupt best_efforts and returns the others', async () => {
        const { supabase } = makeFakeDb([ok([row('a1', { v: 'x' }), row('a2')])])
        const result = await Effect.runPromise(selectBestEffortActivities(supabase, USER_ID, 'run'))

        expect(result.map((run) => run.activityId)).toEqual(['a2'])
    })

    it('fails on a returned error and on a rejected query', async () => {
        const returned = makeFakeDb([{ error: { code: '42P01', message: 'boom' } }])
        const rejected = makeFakeDb([new Error('network')])

        expect(
            failureTag(
                await Effect.runPromiseExit(
                    selectBestEffortActivities(returned.supabase, USER_ID, 'run')
                )
            )
        ).toBe('ActivityQueryError')
        expect(
            failureTag(
                await Effect.runPromiseExit(
                    selectBestEffortActivities(rejected.supabase, USER_ID, 'run')
                )
            )
        ).toBe('ActivityQueryError')
    })
})
