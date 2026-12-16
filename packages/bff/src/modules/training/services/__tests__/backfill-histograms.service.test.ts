import { describe, expect, it, vi } from 'vitest'
import { Effect } from 'effect'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { asClient } from '@roxcoach/bff/lib/tests-utils'
import { makeFakeDb, ok } from '@roxcoach/bff/lib/fake-bd'
import { buildBestEfforts } from '@roxcoach/bff/modules/training/helpers/build-best-efforts.helper'
import { backfillHistograms } from '@roxcoach/bff/modules/training/services/backfill-histograms.service'
import type { StorageReadClient, TrainingClient } from '@roxcoach/bff/modules/training/types'
import type {
    HrHistogram,
    HrSeries,
    PaceHistogram,
    Track,
} from '@roxcoach/bff/modules/training/types/progress'

type Files = Record<string, Uint8Array | Error>
type Stored = {
    hr_histogram?: HrHistogram
    pace_histogram?: PaceHistogram
    hr_series?: HrSeries
    track?: Track
    category?: string
    sport_type?: string | null
}

const USER_ID = 'user-1'

const point = (second: number, hr: number | null, distance: number) => `
    <Trackpoint>
        <Time>2026-11-08T17:00:0${second}Z</Time>
        ${hr === null ? '' : `<HeartRateBpm><Value>${hr}</Value></HeartRateBpm>`}
        <DistanceMeters>${distance}</DistanceMeters>
    </Trackpoint>`

const tcx = (hr: number | null, sport = 'Running') =>
    new TextEncoder().encode(`<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase><Activities><Activity Sport="${sport}"><Id>x</Id>
    <Lap StartTime="2026-11-08T17:00:00Z"><TotalTimeSeconds>3</TotalTimeSeconds>
    <DistanceMeters>9</DistanceMeters><Track>
        ${point(0, hr, 0)}${point(1, hr, 3)}${point(2, hr, 6)}${point(3, hr, 9)}
    </Track></Lap></Activity></Activities></TrainingCenterDatabase>`)

const makeClient = (queue: Parameters<typeof makeFakeDb>[0], files: Files) => {
    const db = makeFakeDb(queue)
    const download = vi.fn(async (path: string) => {
        const file = files[path]
        if (file instanceof Error) throw file
        return { data: file === undefined ? null : new Blob([new Uint8Array(file)]), error: null }
    })
    const storage: StorageReadClient = { storage: { from: () => ({ download }) } }
    // SAFETY: the service only uses the from() and storage parts the fakes implement.
    const client = { ...asClient({ from: db.from }), ...storage } as TrainingClient &
        StorageReadClient
    return { client, db, download }
}

const MISSING_ALL = {
    category: 'run',
    sport_type: 'Running',
    hr_histogram: null,
    pace_histogram: null,
    hr_series: null,
    track: null,
}
const TRACK_150: Track = {
    v: 1,
    step_s: 5,
    points: [[0, 9, null, null, 150, null]],
}
const BEST_EFFORTS_150 = buildBestEfforts(TRACK_150, 'run')
const RIDE_EFFORTS_150 = buildBestEfforts(TRACK_150, 'ride')
const COMPLETE: Stored = {
    hr_histogram: { v: 1, bins: [] },
    pace_histogram: { v: 1, bins: [] },
    hr_series: { v: 1, step_s: 5, points: [] },
}
const target = (id: string, stored: Stored = {}) => ({
    id,
    ...MISSING_ALL,
    ...stored,
    activity_files: [{ storage_path: `user-1/${id}.tcx` }],
})
// SAFETY: the fake only carries rows through; an embedded relation is not a flat FakeRow.
const targets = (...ids: string[]) => ok(ids.map((id) => target(id)) as never)

describe('backfillHistograms', () => {
    it('writes the parsed histogram of every target', async () => {
        const { client, db } = makeClient([targets('a1', 'a2'), ok()], {
            'user-1/a1.tcx': tcx(150),
            'user-1/a2.tcx': tcx(160),
        })
        const result = await Effect.runPromise(backfillHistograms(client, USER_ID))

        expect(result).toEqual({ updated: 2, skipped: 0, failed: 0, failures: [] })
        expect(db.chains[1]?.update).toHaveBeenCalledWith({
            hr_histogram: { v: 1, bins: [[150, 3, 9]] },
            pace_histogram: { v: 1, bins: [[330, 3, 9]] },
            hr_series: { v: 1, step_s: 5, points: [[0, 150]] },
            track: TRACK_150,
            best_efforts: BEST_EFFORTS_150,
        })
        expect(db.chains[2]?.update).toHaveBeenCalledWith({
            hr_histogram: { v: 1, bins: [[160, 3, 9]] },
            pace_histogram: { v: 1, bins: [[330, 3, 9]] },
            hr_series: { v: 1, step_s: 5, points: [[0, 160]] },
            track: { v: 1, step_s: 5, points: [[0, 9, null, null, 160, null]] },
            best_efforts: BEST_EFFORTS_150,
        })
    })

    it('writes an empty HR histogram and still a pace histogram for a file without heart rate and counts it as updated', async () => {
        const { client, db } = makeClient([targets('a1'), ok()], { 'user-1/a1.tcx': tcx(null) })
        const result = await Effect.runPromise(backfillHistograms(client, USER_ID))

        expect(result.updated).toBe(1)
        expect(db.chains[1]?.update).toHaveBeenCalledWith({
            hr_histogram: { v: 1, bins: [] },
            pace_histogram: { v: 1, bins: [[330, 3, 9]] },
            hr_series: { v: 1, step_s: 5, points: [] },
            track: { v: 1, step_s: 5, points: [[0, 9, null, null, null, null]] },
            best_efforts: BEST_EFFORTS_150,
        })
    })

    it('fills only hr_series when both histograms and the track exist', async () => {
        const stored: Stored = {
            hr_histogram: { v: 1, bins: [] },
            pace_histogram: { v: 1, bins: [] },
            track: { v: 1, step_s: 5, points: [] },
        }
        // SAFETY: the fake only carries rows through; an embedded relation is not a flat FakeRow.
        const { client, db } = makeClient([ok([target('a1', stored)] as never), ok()], {
            'user-1/a1.tcx': tcx(150),
        })
        const result = await Effect.runPromise(backfillHistograms(client, USER_ID))

        expect(result.updated).toBe(1)
        expect(db.chains[1]?.update).toHaveBeenCalledWith({
            hr_series: { v: 1, step_s: 5, points: [[0, 150]] },
        })
    })

    it('fills only the track of a run that has everything else', async () => {
        const stored: Stored = {
            hr_histogram: { v: 1, bins: [] },
            pace_histogram: { v: 1, bins: [] },
            hr_series: { v: 1, step_s: 5, points: [] },
        }
        // SAFETY: the fake only carries rows through; an embedded relation is not a flat FakeRow.
        const { client, db } = makeClient([ok([target('a1', stored)] as never), ok()], {
            'user-1/a1.tcx': tcx(150),
        })
        await Effect.runPromise(backfillHistograms(client, USER_ID))

        expect(db.chains[1]?.update).toHaveBeenCalledWith({
            track: TRACK_150,
            best_efforts: BEST_EFFORTS_150,
        })
    })

    it('never fills a track for an activity that is not a run', async () => {
        const stored: Stored = { category: 'other' }
        // SAFETY: the fake only carries rows through; an embedded relation is not a flat FakeRow.
        const { client, db } = makeClient([ok([target('a1', stored)] as never), ok()], {
            'user-1/a1.tcx': tcx(150),
        })
        await Effect.runPromise(backfillHistograms(client, USER_ID))

        expect(db.chains[1]?.update).toHaveBeenCalledWith(
            expect.not.objectContaining({ track: expect.anything() })
        )
    })

    it('selects runs without a track and nothing else for the track', async () => {
        const { client, db } = makeClient([ok([])], {})
        await Effect.runPromise(backfillHistograms(client, USER_ID))

        expect(db.chains[0]?.or).toHaveBeenCalledWith(
            'hr_histogram.is.null,pace_histogram.is.null,hr_series.is.null,and(category.in.(run,ride),track.is.null),and(category.eq.other,track.is.null,or(sport_type.ilike.cycling,sport_type.ilike.biking,sport_type.ilike.ride,sport_type.ilike.road_biking))'
        )
    })

    it('fills the track of a ride that has everything else', async () => {
        const stored: Stored = { ...COMPLETE, category: 'ride', sport_type: 'Biking' }
        // SAFETY: the fake only carries rows through; an embedded relation is not a flat FakeRow.
        const { client, db } = makeClient([ok([target('a1', stored)] as never), ok()], {
            'user-1/a1.tcx': tcx(150, 'Biking'),
        })
        await Effect.runPromise(backfillHistograms(client, USER_ID))

        expect(db.chains[1]?.update).toHaveBeenCalledWith({
            track: TRACK_150,
            best_efforts: RIDE_EFFORTS_150,
        })
    })

    it('does not write best efforts when the track was already stored', async () => {
        const stored: Stored = { track: { v: 1, step_s: 5, points: [] } }
        // SAFETY: the fake only carries rows through; an embedded relation is not a flat FakeRow.
        const { client, db } = makeClient([ok([target('a1', stored)] as never), ok()], {
            'user-1/a1.tcx': tcx(150),
        })
        await Effect.runPromise(backfillHistograms(client, USER_ID))

        expect(db.chains[1]?.update).toHaveBeenCalledWith(
            expect.not.objectContaining({ best_efforts: expect.anything() })
        )
    })

    it('turns a cycling file stored as other into a ride with its track', async () => {
        const stored: Stored = { ...COMPLETE, category: 'other', sport_type: 'Biking' }
        // SAFETY: the fake only carries rows through; an embedded relation is not a flat FakeRow.
        const { client, db } = makeClient([ok([target('a1', stored)] as never), ok()], {
            'user-1/a1.tcx': tcx(150, 'Biking'),
        })
        const result = await Effect.runPromise(backfillHistograms(client, USER_ID))

        expect(db.chains[1]?.update).toHaveBeenCalledWith({
            category: 'ride',
            track: TRACK_150,
            best_efforts: RIDE_EFFORTS_150,
        })
        expect(result).toMatchObject({ updated: 1, skipped: 0 })
    })

    it('skips a cycling file that still parses as other and writes nothing', async () => {
        const stored: Stored = { ...COMPLETE, category: 'other', sport_type: 'cycling' }
        // SAFETY: the fake only carries rows through; an embedded relation is not a flat FakeRow.
        const { client, db } = makeClient([ok([target('a1', stored)] as never)], {
            'user-1/a1.tcx': tcx(150, 'Other'),
        })
        const result = await Effect.runPromise(backfillHistograms(client, USER_ID))

        expect(db.chains).toHaveLength(1)
        expect(result).toMatchObject({ updated: 0, skipped: 1, failed: 0 })
    })

    it('counts parse and download failures, records only id and code, and keeps going', async () => {
        const { client } = makeClient([targets('a1', 'a2', 'a3'), ok()], {
            'user-1/a1.tcx': new TextEncoder().encode('not a training file'),
            'user-1/a2.tcx': new Error('network down'),
            'user-1/a3.tcx': tcx(150),
        })
        const result = await Effect.runPromise(backfillHistograms(client, USER_ID))

        expect(result.updated).toBe(1)
        expect(result.failed).toBe(2)
        expect(result.failures.map((failure) => failure.activityId)).toEqual(['a1', 'a2'])
        expect(result.failures[1]?.errorCode).toBe(ErrorCode.TRAINING_FILE_STORAGE_GET)
        expect(Object.keys(result.failures[0] ?? {}).toSorted()).toEqual([
            'activityId',
            'errorCode',
        ])
        expect(JSON.stringify(result)).not.toContain('user-1/')
    })

    it('counts a failed update and keeps going', async () => {
        const { client } = makeClient(
            [
                targets('a1', 'a2'),
                { data: null, error: { code: '42501', message: 'denied' } },
                ok(),
            ],
            { 'user-1/a1.tcx': tcx(150), 'user-1/a2.tcx': tcx(150) }
        )
        const result = await Effect.runPromise(backfillHistograms(client, USER_ID))

        expect(result).toMatchObject({ updated: 1, failed: 1 })
        expect(result.failures[0]).toEqual({
            activityId: 'a1',
            errorCode: ErrorCode.TRAINING_HR_HISTOGRAM_UPDATE_ERR,
        })
    })

    it('does nothing when no target is left', async () => {
        const { client } = makeClient([ok([])], {})
        expect(await Effect.runPromise(backfillHistograms(client, USER_ID))).toEqual({
            updated: 0,
            skipped: 0,
            failed: 0,
            failures: [],
        })
    })
})
