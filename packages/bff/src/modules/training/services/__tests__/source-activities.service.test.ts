// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { Effect } from 'effect'
import type { User } from '@supabase/supabase-js'
import { failureTag } from '@roxcoach/bff/lib/tests-utils'
import { makeFakeDb, ok } from '@roxcoach/bff/lib/fake-bd'
import {
    clearSourceActivities,
    clearSourceActivitiesWithFiles,
    countSourceActivities,
} from '@roxcoach/bff/modules/training/services/source-activities.service'

// SAFETY: the services only read `user.id`.
const USER = { id: 'user-1' } as User

const failingClient = async () => {
    throw new Error('no cookies')
}

describe('source activities service', () => {
    it('counts with the athlete client and the user id', async () => {
        const { chains, supabase } = makeFakeDb([{ data: null, count: 5, error: null }])
        const createClient = vi.fn(async () => supabase)

        const count = await Effect.runPromise(
            countSourceActivities(USER, 'lyfta', { createClient })
        )

        expect(count).toBe(5)
        expect(createClient).toHaveBeenCalledTimes(1)
        expect(chains[0]?.eq).toHaveBeenNthCalledWith(1, 'user_id', 'user-1')
    })

    it('clears with the athlete client and returns how many were deleted', async () => {
        const { chains, supabase } = makeFakeDb([ok([{ id: 'a' }, { id: 'b' }])])
        const createClient = vi.fn(async () => supabase)

        const deleted = await Effect.runPromise(
            clearSourceActivities(USER, 'zepp', { createClient })
        )

        expect(deleted).toBe(2)
        expect(chains[0]?.eq).toHaveBeenNthCalledWith(2, 'source', 'zepp')
    })

    it('fails with CreateSbClientError when the client cannot be created', async () => {
        const exit = await Effect.runPromiseExit(
            clearSourceActivities(USER, 'lyfta', { createClient: failingClient })
        )

        expect(failureTag(exit)).toBe('CreateSbClientError')
    })
})

describe('clearSourceActivitiesWithFiles', () => {
    const makeClient = (queue: Parameters<typeof makeFakeDb>[0], failing = false) => {
        const db = makeFakeDb(queue)
        const remove = vi.fn(async (_paths: string[]) => ({
            error: failing ? { message: 'down' } : null,
        }))
        const client = Object.assign(db.supabase, { storage: { from: () => ({ remove }) } })
        return { ...db, remove, createClient: async () => client }
    }

    it('removes the files of the source before its rows', async () => {
        const { chains, remove, createClient } = makeClient([
            ok([{ storage_path: 'user-1/a.fit' }, { storage_path: 'user-1/b.fit' }]),
            ok([{ id: 'a' }, { id: 'b' }]),
        ])

        const deleted = await Effect.runPromise(
            clearSourceActivitiesWithFiles(USER, 'coros', { createClient })
        )

        expect(deleted).toBe(2)
        expect(remove).toHaveBeenCalledWith(['user-1/a.fit', 'user-1/b.fit'])
        expect(chains[0]?.eq).toHaveBeenCalledWith('user_id', 'user-1')
        expect(chains[0]?.eq).toHaveBeenCalledWith('activities.source', 'coros')
        expect(chains[1]?.delete).toHaveBeenCalled()
    })

    it('keeps the rows when the files could not be removed, so it can be repeated', async () => {
        const { chains, createClient } = makeClient([ok([{ storage_path: 'user-1/a.fit' }])], true)

        const exit = await Effect.runPromiseExit(
            clearSourceActivitiesWithFiles(USER, 'coros', { createClient })
        )

        expect(failureTag(exit)).toBe('ActivityFileStorageError')
        expect(chains).toHaveLength(1)
    })

    it('asks the storage for nothing when the source has no files', async () => {
        const { remove, createClient } = makeClient([ok([]), ok([])])

        await Effect.runPromise(clearSourceActivitiesWithFiles(USER, 'coros', { createClient }))

        expect(remove).not.toHaveBeenCalled()
    })
})
