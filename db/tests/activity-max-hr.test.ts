// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createUser } from '@db/tests/helpers/fixtures'
import { createTestDb, type TestDb } from '@db/tests/helpers/pglite'

type ProfileRow = { max_hr: number | null }
type ActivitySource = 'manual' | 'zepp'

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

async function createProfile(userId: string, maxHr: number | null = null): Promise<void> {
    await testDb.db.query(
        'insert into roxcoach.athlete_profiles (user_id, display_name, max_hr) values ($1, $2, $3)',
        [userId, 'Athlete', maxHr]
    )
}

async function getMaxHr(userId: string): Promise<number | null> {
    const result = await testDb.db.query<ProfileRow>(
        'select max_hr from roxcoach.athlete_profiles where user_id = $1',
        [userId]
    )
    return result.rows[0]?.max_hr ?? null
}

async function insertActivity(
    userId: string,
    maxHr: number | null,
    source: ActivitySource = 'zepp'
): Promise<string> {
    const result = await testDb.db.query<{ id: string }>(
        `insert into roxcoach.activities
            (user_id, source, category, name, started_at, local_date, max_hr)
         values ($1, $2, 'run', 'Run', now(), current_date, $3)
         returning id`,
        [userId, source, maxHr]
    )
    return result.rows[0].id
}

describe('activity-derived athlete max heart rate', () => {
    it('sets an empty profile value and only raises it for valid activity peaks', async () => {
        const userId = await createUser(testDb)
        await createProfile(userId)
        await testDb.asUser(userId)

        const activityId = await insertActivity(userId, 172, 'manual')
        expect(await getMaxHr(userId)).toBe(172)

        await insertActivity(userId, 160)
        await insertActivity(userId, null)
        await insertActivity(userId, 231)
        expect(await getMaxHr(userId)).toBe(172)

        await testDb.db.query('update roxcoach.activities set max_hr = $1 where id = $2', [
            186,
            activityId,
        ])
        expect(await getMaxHr(userId)).toBe(186)
    })

    it('does not replace a higher manually saved maximum or exceed the resting heart rate', async () => {
        const userId = await createUser(testDb)
        const otherUserId = await createUser(testDb)
        await createProfile(userId, 200)
        await createProfile(otherUserId)
        await testDb.asSuperuser()
        await testDb.db.query(
            'update roxcoach.athlete_profiles set max_hr = null, resting_hr = 120 where user_id = $1',
            [otherUserId]
        )
        await testDb.asUser(userId)

        await insertActivity(userId, 190)
        expect(await getMaxHr(userId)).toBe(200)

        await testDb.asUser(otherUserId)
        await insertActivity(otherUserId, 120)
        expect(await getMaxHr(otherUserId)).toBeNull()
    })
})
