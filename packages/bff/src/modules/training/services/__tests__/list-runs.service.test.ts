import { describe, expect, it } from 'vitest'
import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { CreateSbClientError } from '@roxcoach/bff/lib/errors'
import { makeFakeDb, ok } from '@roxcoach/bff/lib/fake-bd'
import { failureTag } from '@roxcoach/bff/lib/tests-utils'
import { listRuns } from '@roxcoach/bff/modules/training/services/list-runs.service'

// SAFETY: the service only reads `user.id`.
const USER = { id: 'user-1' } as User

describe('listRuns', () => {
    it('returns the runs of the signed-in user', async () => {
        const { chains, supabase } = makeFakeDb([
            ok([
                {
                    id: 'a1',
                    name: 'Easy run',
                    local_date: '2026-12-13',
                    distance_m: null,
                    moving_time_s: null,
                    elapsed_time_s: 2762,
                    avg_speed_mps: null,
                    avg_hr: 152,
                },
            ]),
        ])

        const runs = await Effect.runPromise(
            listRuns(USER, { createClient: () => Effect.succeed(supabase) })
        )

        expect(runs).toEqual([
            {
                id: 'a1',
                name: 'Easy run',
                localDate: '2026-12-13',
                distanceM: null,
                movingTimeS: null,
                elapsedTimeS: 2762,
                avgSpeedMps: null,
                avgHr: 152,
            },
        ])
        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', 'user-1')
    })

    it('fails when the client cannot be created', async () => {
        const error = new CreateSbClientError({
            cause: 'x',
            error_hash: ErrorCode.TRAINING_SB_CLIENT,
        })

        expect(
            failureTag(
                await Effect.runPromiseExit(
                    listRuns(USER, { createClient: () => Effect.fail(error) })
                )
            )
        ).toBe('CreateSbClientError')
    })
})
