// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { Effect } from 'effect'
import { z } from 'zod'
import { makeFakeDb, ok } from '@roxcoach/bff/lib/fake-bd'
import {
    findKnownZeppTrackIds,
    findZeppDuplicateTrackIds,
    importZeppActivity,
} from '@roxcoach/bff/modules/training/services/import-zepp-activity.service'
import {
    ACTIVITY,
    context,
    LAP,
    LAP_ROW,
    SUMMARY,
    USER,
} from '@roxcoach/bff/modules/training/services/__tests__/import-zepp-fixtures'
import { buildBestEfforts } from '@roxcoach/bff/modules/training/helpers/build-best-efforts.helper'
import { buildTrack } from '@roxcoach/bff/modules/training/helpers/build-track.helper'

const insertedRow = (chain: ReturnType<typeof makeFakeDb>['chains'][number] | undefined) =>
    z
        .object({
            source: z.string(),
            source_id: z.string(),
            user_id: z.string(),
            local_date: z.string(),
            category: z.string(),
            run_type: z.string().nullable(),
            hr_histogram: z.object({ bins: z.array(z.array(z.number())) }),
            pace_histogram: z.object({ bins: z.array(z.array(z.number())) }),
            track: z.unknown(),
            best_efforts: z.unknown(),
        })
        .parse(chain?.insert.mock.calls[0]?.[0])

describe('importZeppActivity', () => {
    it('stores the run as a zepp activity with histograms built from its samples', async () => {
        const { chains, supabase } = makeFakeDb([ok(null), ok({ id: 'activity-1' })])

        const result = await Effect.runPromise(
            importZeppActivity(
                USER,
                SUMMARY,
                ACTIVITY('2026-11-17T19:18:00.000Z'),
                context(supabase, 'Europe/Lisbon')
            )
        )

        expect(result).toEqual({ created: true })
        const row = insertedRow(chains[1])
        expect(row).toMatchObject({
            source: 'zepp',
            source_id: '1794943080',
            user_id: USER,
            category: 'run',
            local_date: '2026-11-17',
        })
        expect(row.hr_histogram.bins[0]?.[0]).toBe(150)
        expect(row.pace_histogram.bins.length).toBeGreaterThan(0)
        expect(chains).toHaveLength(2)
    })

    it('stores the track built from the samples', async () => {
        const { chains, supabase } = makeFakeDb([ok(null), ok({ id: 'activity-1' })])
        const activity = ACTIVITY('2026-11-17T19:18:00.000Z')

        await Effect.runPromise(
            importZeppActivity(USER, SUMMARY, activity, context(supabase, 'Europe/Lisbon'))
        )

        expect(insertedRow(chains[1]).track).toEqual(
            buildTrack(activity.samples, activity.startedAt)
        )
        expect(buildTrack(activity.samples, activity.startedAt).points[0]).toEqual([
            0, 12, 38.71004, -9.13, 150, 3,
        ])
    })

    it('stores the best efforts of the run track', async () => {
        const { chains, supabase } = makeFakeDb([ok(null), ok({ id: 'activity-1' })])
        const activity = ACTIVITY('2026-11-17T19:18:00.000Z')

        await Effect.runPromise(
            importZeppActivity(USER, SUMMARY, activity, context(supabase, 'Europe/Lisbon'))
        )

        expect(insertedRow(chains[1]).best_efforts).toEqual(
            buildBestEfforts(buildTrack(activity.samples, activity.startedAt), 'run')
        )
    })

    it('stores a ride with its track and no run type', async () => {
        const { chains, supabase } = makeFakeDb([ok(null), ok({ id: 'activity-1' })])
        const activity = { ...ACTIVITY('2026-11-17T19:18:00.000Z'), category: 'ride' as const }

        await Effect.runPromise(
            importZeppActivity(USER, SUMMARY, activity, context(supabase, 'Europe/Lisbon'))
        )

        const row = insertedRow(chains[1])
        expect(row.category).toBe('ride')
        expect(row.run_type).toBeNull()
        expect(row.track).toEqual(buildTrack(activity.samples, activity.startedAt))
        expect(row.best_efforts).toEqual(
            buildBestEfforts(buildTrack(activity.samples, activity.startedAt), 'ride')
        )
    })

    it('a Zepp run gets its type from context.runTypeRules', async () => {
        const { chains, supabase } = makeFakeDb([ok(null), ok({ id: 'activity-1' })])
        const rules = { shortRunMaxM: 50, longRunMinM: 80, fastPaceSPerKm: 300 }

        await Effect.runPromise(
            importZeppActivity(
                USER,
                SUMMARY,
                ACTIVITY('2026-11-17T19:18:00.000Z'),
                context(supabase, 'UTC', rules)
            )
        )

        expect(insertedRow(chains[1]).run_type).toBe('long')
    })

    it('stores the laps of the run with the new activity', async () => {
        const { chains, supabase } = makeFakeDb([ok(null), ok({ id: 'activity-1' }), ok()])

        const result = await Effect.runPromise(
            importZeppActivity(
                USER,
                SUMMARY,
                { ...ACTIVITY('2026-11-17T19:18:00.000Z'), laps: [LAP] },
                context(supabase, 'UTC')
            )
        )

        expect(result).toEqual({ created: true })
        expect(chains[2]?.insert).toHaveBeenCalledWith([LAP_ROW])
    })

    it('removes the new activity when its laps cannot be stored, so the next sync retries it', async () => {
        const { chains, supabase } = makeFakeDb([
            ok(null),
            ok({ id: 'activity-1' }),
            { data: null, error: { code: '500', message: 'boom' } },
            ok([{ id: 'activity-1' }]),
        ])

        const exit = await Effect.runPromiseExit(
            importZeppActivity(
                USER,
                SUMMARY,
                { ...ACTIVITY('2026-11-17T19:18:00.000Z'), laps: [LAP] },
                context(supabase, 'UTC')
            )
        )

        expect(exit._tag).toBe('Failure')
        expect(chains[3]?.delete).toHaveBeenCalled()
        expect(chains[3]?.eq).toHaveBeenCalledWith('id', 'activity-1')
    })

    it('uses the athlete timezone for the local date', async () => {
        const { chains, supabase } = makeFakeDb([ok(null), ok({ id: 'activity-1' })])

        await Effect.runPromise(
            importZeppActivity(
                USER,
                SUMMARY,
                ACTIVITY('2026-11-17T23:50:00.000Z'),
                context(supabase, 'Asia/Tokyo')
            )
        )

        expect(insertedRow(chains[1]).local_date).toBe('2026-11-18')
    })

    it('reports an already imported run as not created', async () => {
        const { supabase } = makeFakeDb([
            ok(null),
            { data: null, error: { code: '23505', message: 'duplicate key' } },
        ])

        const result = await Effect.runPromise(
            importZeppActivity(
                USER,
                SUMMARY,
                ACTIVITY('2026-11-17T19:18:00.000Z'),
                context(supabase, 'UTC')
            )
        )

        expect(result).toEqual({ created: false })
    })

    it('skips a run that starts within five minutes of an activity the athlete already has', async () => {
        const { chains, supabase } = makeFakeDb([ok({ id: 'uploaded-by-hand' })])

        const result = await Effect.runPromise(
            importZeppActivity(
                USER,
                SUMMARY,
                ACTIVITY('2026-11-17T19:18:00.000Z'),
                context(supabase, 'UTC')
            )
        )

        expect(result).toEqual({ created: false })
        expect(chains).toHaveLength(1)
        expect(chains[0]?.gte).toHaveBeenCalledWith('started_at', '2026-11-17T19:13:00.000Z')
    })

    it('does not count an earlier Zepp activity as a duplicate (a stopped start-up run)', async () => {
        const { chains, supabase } = makeFakeDb([ok(null), ok({ id: 'activity-1' })])

        await Effect.runPromise(
            importZeppActivity(
                USER,
                SUMMARY,
                ACTIVITY('2026-11-17T19:18:00.000Z'),
                context(supabase, 'UTC')
            )
        )

        expect(chains[0]?.neq).toHaveBeenCalledWith('source', 'zepp')
    })
})

describe('findKnownZeppTrackIds', () => {
    it('returns the track ids already stored as zepp activities of the user', async () => {
        const { chains, supabase } = makeFakeDb([ok([{ source_id: '1794943080' }])])

        const known = await Effect.runPromise(
            findKnownZeppTrackIds(USER, ['1794943080', '1'], context(supabase, 'UTC'))
        )

        expect([...known]).toEqual(['1794943080'])
        expect(chains[0]?.eq).toHaveBeenCalledWith('source', 'zepp')
    })
})

describe('findZeppDuplicateTrackIds', () => {
    it('returns the runs that start within five minutes of an activity the athlete already has', async () => {
        const { chains, supabase } = makeFakeDb([ok([{ started_at: '2026-11-17T19:20:22+00:00' }])])

        const duplicates = await Effect.runPromise(
            findZeppDuplicateTrackIds(USER, ['1794943080', '1794900000'], context(supabase, 'UTC'))
        )

        expect([...duplicates]).toEqual(['1794943080'])
        expect(chains[0]?.neq).toHaveBeenCalledWith('source', 'zepp')
    })

    it('does not query when there are no runs', async () => {
        const { from, supabase } = makeFakeDb([])

        const duplicates = await Effect.runPromise(
            findZeppDuplicateTrackIds(USER, [], context(supabase, 'UTC'))
        )

        expect(duplicates.size).toBe(0)
        expect(from).not.toHaveBeenCalled()
    })
})
