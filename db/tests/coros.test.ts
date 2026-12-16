// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createUser } from '@db/tests/helpers/fixtures'
import { createTestDb, type TestDb } from '@db/tests/helpers/pglite'

type ReservedRow = { reserved: boolean }
type CountRow = { count: number }

const INSUFFICIENT_PRIVILEGE = '42501'

let testDb: TestDb

beforeAll(async () => {
    testDb = await createTestDb()
})

afterAll(async () => {
    await testDb.close()
})

beforeEach(async () => {
    await testDb.asService()
})

async function reserve(userId: string): Promise<boolean> {
    const result = await testDb.db.query<ReservedRow>(
        'select roxcoach.reserve_coros_fit_download($1) as reserved',
        [userId]
    )
    return result.rows[0].reserved
}

async function seedReservations(userId: string, count: number, age: string): Promise<void> {
    await testDb.db.query(
        `insert into roxcoach.coros_fit_quotas (user_id, reserved_at)
         values ($1, array_fill(now() - $2::interval, array[$3::int]))`,
        [userId, age, count]
    )
}

async function countReservations(userId: string): Promise<number> {
    const result = await testDb.db.query<CountRow>(
        'select cardinality(reserved_at) as count from roxcoach.coros_fit_quotas where user_id = $1',
        [userId]
    )
    return result.rows[0].count
}

describe('reserve_coros_fit_download', () => {
    it('records the first download of an athlete', async () => {
        const userId = await createUser(testDb)
        await testDb.asService()

        expect(await reserve(userId)).toBe(true)
        expect(await countReservations(userId)).toBe(1)
    })

    it('allows the 50th download of the window and refuses the 51st without recording it', async () => {
        const userId = await createUser(testDb)
        await testDb.asService()
        await seedReservations(userId, 49, '1 hour')

        expect(await reserve(userId)).toBe(true)
        expect(await reserve(userId)).toBe(false)
        expect(await countReservations(userId)).toBe(50)
    })

    it('still counts a download made just under 24 hours ago', async () => {
        const userId = await createUser(testDb)
        await testDb.asService()
        await seedReservations(userId, 50, '23 hours 59 minutes')

        expect(await reserve(userId)).toBe(false)
    })

    it('forgets downloads older than 24 hours', async () => {
        const userId = await createUser(testDb)
        await testDb.asService()
        await seedReservations(userId, 50, '24 hours 1 second')

        expect(await reserve(userId)).toBe(true)
        expect(await countReservations(userId)).toBe(1)
    })

    it('never lets parallel calls pass the limit', async () => {
        const userId = await createUser(testDb)
        await testDb.asService()
        await seedReservations(userId, 48, '1 hour')

        const results = await Promise.all(Array.from({ length: 5 }, () => reserve(userId)))

        expect(results.filter(Boolean)).toHaveLength(2)
    })

    it('keeps the quota of each athlete apart', async () => {
        const full = await createUser(testDb)
        const other = await createUser(testDb)
        await testDb.asService()
        await seedReservations(full, 50, '1 hour')

        expect(await reserve(other)).toBe(true)
    })

    it('cannot be called by a signed-in or anonymous user', async () => {
        const userId = await createUser(testDb)

        await testDb.asUser(userId)
        await expect(reserve(userId)).rejects.toMatchObject({ code: INSUFFICIENT_PRIVILEGE })
        await testDb.asAnon()
        await expect(reserve(userId)).rejects.toMatchObject({ code: INSUFFICIENT_PRIVILEGE })
    })
})
