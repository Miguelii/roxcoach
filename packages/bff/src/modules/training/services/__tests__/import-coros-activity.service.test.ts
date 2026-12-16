// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { Effect } from 'effect'
import { z } from 'zod'
import { makeFakeDb, ok } from '@roxcoach/bff/lib/fake-bd'
import { failureTag } from '@roxcoach/bff/lib/tests-utils'
import { parseFit } from '@roxcoach/bff/modules/training/helpers/parse-fit.helper'
import { context } from '@roxcoach/bff/modules/training/services/__tests__/import-zepp-fixtures'
import {
    findCorosDuplicateIds,
    findKnownCorosIds,
    importCorosActivity,
} from '@roxcoach/bff/modules/training/services/import-coros-activity.service'

const USER_ID = 'user-coros-1'
const FIXTURES = new URL('../../helpers/__tests__/fixtures/', import.meta.url)
const FIT = new Uint8Array(readFileSync(new URL('zepp-hyrox-test.fit', FIXTURES)))
const TCX = new Uint8Array(readFileSync(new URL('zepp-hyrox-test.tcx', FIXTURES)))

const insertedSchema = z.object({
    user_id: z.string(),
    source: z.string(),
    source_id: z.string(),
    category: z.string(),
    local_date: z.string(),
})
const fileSchema = z.object({ user_id: z.string(), storage_path: z.string(), format: z.string() })

const setup = (queue: Parameters<typeof makeFakeDb>[0], timeZone = 'UTC') => {
    const db = makeFakeDb(queue)
    const upload = vi.fn(async (_path: string) => ({ error: null }))
    const remove = vi.fn(async (_paths: string[]) => ({ error: null }))
    const storage = { storage: { from: () => ({ upload, remove }) } }
    const run = (bytes: Uint8Array = FIT) =>
        Effect.runPromiseExit(
            importCorosActivity(
                USER_ID,
                { id: 'label-1', bytes },
                context(db.supabase, timeZone),
                storage
            )
        )
    const inserted = (index: number) => db.chains[index]?.insert.mock.calls[0]?.[0]
    return { db, upload, remove, run, inserted }
}

// Calls in order: hash lookup, start lookup, activity insert, laps insert, file insert.
const HAPPY = [ok(), ok(), ok({ id: 'activity-1' }), ok(), ok()]
const violation = { data: null, error: { code: '23505', message: 'duplicate key' } }

describe('importCorosActivity', () => {
    it('stores the activity under its COROS id, with its file, for the athlete', async () => {
        const { db, upload, run, inserted } = setup(HAPPY)
        const parsed = await Effect.runPromise(parseFit(FIT))

        expect(await run()).toMatchObject({ value: { created: true } })

        const activity = insertedSchema.parse(inserted(2))
        const files = db.chains.map((_chain, index) => fileSchema.safeParse(inserted(index)))
        const file = files.find((candidate) => candidate.success)?.data
        expect(activity).toEqual({
            user_id: USER_ID,
            source: 'coros',
            source_id: 'label-1',
            category: parsed.category,
            local_date: parsed.startedAt.slice(0, 10),
        })
        expect(file).toMatchObject({ user_id: USER_ID, format: 'fit' })
        expect(upload.mock.calls[0]?.[0]).toBe(file?.storage_path)
        expect(file?.storage_path.startsWith(`${USER_ID}/`)).toBe(true)
    })

    it('dates the activity in the timezone of the athlete', async () => {
        const parsed = await Effect.runPromise(parseFit(FIT))
        const dates = await Promise.all(
            ['Pacific/Kiritimati', 'Pacific/Pago_Pago'].map(async (timeZone) => {
                const { run, inserted } = setup(HAPPY, timeZone)
                await run()
                return { timeZone, date: insertedSchema.parse(inserted(2)).local_date }
            })
        )

        for (const { timeZone, date } of dates) {
            expect(date).toBe(
                new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date(parsed.startedAt))
            )
        }
        expect(dates[0].date).not.toBe(dates[1].date)
    })

    it.each([
        ['the same file', [ok({ id: 'file-1' }), ok()]],
        ['a near-time activity of another source', [ok(), ok({ id: 'activity-0' })]],
    ])('skips %s without storing anything', async (_case, queue) => {
        const { db, upload, run } = setup(queue)

        expect(await run()).toMatchObject({ value: { created: false } })
        expect(upload).not.toHaveBeenCalled()
        expect(db.chains.every((chain) => chain.insert.mock.calls.length === 0)).toBe(true)
    })

    it('keeps the existing activity and drops the new file when the COROS id already exists', async () => {
        const { db, upload, remove, run } = setup([ok(), ok(), violation])

        expect(await run()).toMatchObject({ value: { created: false } })
        expect(remove).toHaveBeenCalledWith([upload.mock.calls[0]?.[0]])
        expect(db.chains.some((chain) => chain.delete.mock.calls.length > 0)).toBe(false)
    })

    it('removes the activity and its file when the laps or the file row fail', async () => {
        const failure = { data: null, error: { code: '500', message: 'down' } }
        const { db, remove, run } = setup([
            ok(),
            ok(),
            ok({ id: 'activity-1' }),
            failure,
            failure,
            ok(),
        ])

        expect(failureTag(await run())).toBe('ActivityWriteError')
        expect(db.chains.at(-1)?.delete).toHaveBeenCalled()
        expect(remove).toHaveBeenCalledTimes(1)
    })

    it.each([
        ['a truncated FIT', FIT.slice(0, 200), 'ActivityFileParseError'],
        ['another file format', TCX, 'ActivityFileParseError'],
        ['a file over 10 MB', new Uint8Array(10 * 1024 * 1024 + 1), 'ActivityFileTooLargeError'],
    ])('refuses %s before any query', async (_case, bytes, tag) => {
        const { db, upload, run } = setup([])

        expect(failureTag(await run(bytes))).toBe(tag)
        expect(db.from).not.toHaveBeenCalled()
        expect(upload).not.toHaveBeenCalled()
    })
})

describe('findKnownCorosIds', () => {
    it('reads the COROS activities of the athlete in bounded groups', async () => {
        const ids = Array.from({ length: 150 }, (_, index) => `label-${index}`)
        const db = makeFakeDb([ok([{ source_id: 'label-3' }]), ok([{ source_id: 'label-120' }])])

        const known = await Effect.runPromise(
            findKnownCorosIds(USER_ID, ids, context(db.supabase, 'UTC'))
        )

        expect([...known]).toEqual(['label-3', 'label-120'])
        expect(db.chains).toHaveLength(2)
        expect(db.chains[0]?.eq).toHaveBeenCalledWith('user_id', USER_ID)
        expect(db.chains[0]?.eq).toHaveBeenCalledWith('source', 'coros')
    })
})

describe('findCorosDuplicateIds', () => {
    it('finds activities that start within five minutes of one from another source', async () => {
        const db = makeFakeDb([ok([{ started_at: '2026-12-01T08:00:00+00:00' }])])

        const duplicates = await Effect.runPromise(
            findCorosDuplicateIds(
                USER_ID,
                [
                    { id: 'near', startedAt: '2026-12-01T08:05:00.000Z' },
                    { id: 'far', startedAt: '2026-12-01T08:05:01.000Z' },
                    { id: 'unknown', startedAt: null },
                ],
                context(db.supabase, 'UTC')
            )
        )

        expect([...duplicates]).toEqual(['near'])
        expect(db.chains[0]?.neq).toHaveBeenCalledWith('source', 'coros')
    })
})
