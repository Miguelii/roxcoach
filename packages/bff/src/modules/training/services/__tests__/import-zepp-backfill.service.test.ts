// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { Effect } from 'effect'
import { makeFakeDb, ok } from '@roxcoach/bff/lib/fake-bd'
import { buildBestEfforts } from '@roxcoach/bff/modules/training/helpers/build-best-efforts.helper'
import { buildTrack } from '@roxcoach/bff/modules/training/helpers/build-track.helper'
import {
    backfillZeppRun,
    findZeppRunsToBackfill,
} from '@roxcoach/bff/modules/training/services/import-zepp-activity.service'
import {
    ACTIVITY,
    context,
    LAP,
    LAP_ROW,
    USER,
} from '@roxcoach/bff/modules/training/services/__tests__/import-zepp-fixtures'

describe('findZeppRunsToBackfill', () => {
    it('maps each imported run missing its laps or its track to what is missing', async () => {
        const { chains, supabase } = makeFakeDb([
            ok([
                { id: 'activity-1', source_id: '1' },
                { id: 'activity-2', source_id: '2' },
                { id: 'activity-3', source_id: '3' },
            ]),
            ok([{ activity_id: 'activity-1' }, { activity_id: 'activity-3' }]),
            ok([{ id: 'activity-1' }]),
        ])

        const missing = await Effect.runPromise(
            findZeppRunsToBackfill(USER, ['1', '2', '3'], context(supabase, 'UTC'))
        )

        expect([...missing]).toEqual([
            ['1', { activityId: 'activity-1', laps: false, track: true }],
            ['2', { activityId: 'activity-2', laps: true, track: false }],
        ])
        expect(chains[0]?.eq).toHaveBeenCalledWith('source', 'zepp')
        expect(chains[1]?.in).toHaveBeenCalledWith('activity_id', [
            'activity-1',
            'activity-2',
            'activity-3',
        ])
        expect(chains[2]?.is).toHaveBeenCalledWith('track', null)
        expect(chains[2]?.eq).toHaveBeenCalledWith('user_id', USER)
    })

    it('does not query when there are no runs', async () => {
        const { from, supabase } = makeFakeDb([])

        const missing = await Effect.runPromise(
            findZeppRunsToBackfill(USER, [], context(supabase, 'UTC'))
        )

        expect(missing.size).toBe(0)
        expect(from).not.toHaveBeenCalled()
    })
})

describe('backfillZeppRun', () => {
    const activity = { ...ACTIVITY('2026-11-17T19:18:00.000Z'), laps: [LAP] }

    it('writes only the laps when only the laps are missing', async () => {
        const { chains, supabase } = makeFakeDb([ok(), ok()])

        await Effect.runPromise(
            backfillZeppRun(
                USER,
                'activity-1',
                { laps: true, track: false },
                activity,
                context(supabase, 'UTC')
            )
        )

        expect(chains).toHaveLength(2)
        expect(chains[0]?.delete).toHaveBeenCalled()
        expect(chains[1]?.insert).toHaveBeenCalledWith([LAP_ROW])
    })

    it('writes only the track when only the track is missing', async () => {
        const { chains, supabase } = makeFakeDb([ok()])

        await Effect.runPromise(
            backfillZeppRun(
                USER,
                'activity-1',
                { laps: false, track: true },
                activity,
                context(supabase, 'UTC')
            )
        )

        expect(chains).toHaveLength(1)
        expect(chains[0]?.update).toHaveBeenCalledWith({
            track: buildTrack(activity.samples, activity.startedAt),
            best_efforts: buildBestEfforts(buildTrack(activity.samples, activity.startedAt), 'run'),
        })
        expect(chains[0]?.eq).toHaveBeenCalledWith('id', 'activity-1')
        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', USER)
    })

    it('writes the best efforts with the track of a ride', async () => {
        const { chains, supabase } = makeFakeDb([ok()])
        const ride = { ...activity, category: 'ride' as const }

        await Effect.runPromise(
            backfillZeppRun(
                USER,
                'activity-1',
                { laps: false, track: true },
                ride,
                context(supabase, 'UTC')
            )
        )

        expect(chains[0]?.update).toHaveBeenCalledWith({
            track: buildTrack(ride.samples, ride.startedAt),
            best_efforts: buildBestEfforts(buildTrack(ride.samples, ride.startedAt), 'ride'),
        })
    })

    it('fails with ActivityWriteError when the track update returns an error', async () => {
        const { supabase } = makeFakeDb([{ data: null, error: { code: '42501', message: 'no' } }])

        const exit = await Effect.runPromiseExit(
            backfillZeppRun(
                USER,
                'activity-1',
                { laps: false, track: true },
                activity,
                context(supabase, 'UTC')
            )
        )

        expect(JSON.stringify(exit)).toContain('ActivityWriteError')
    })
})
