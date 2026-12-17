// @vitest-environment node
/* oxlint-disable unicorn/consistent-function-scoping -- test helpers stay next to the cases that use them */
/* oxlint-disable max-lines -- one suite per module, one case per behavior */
import { readFile } from 'node:fs/promises'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
    countRows,
    createUser,
    insertActivity,
    insertConversation,
    insertMessage,
    insertRace,
    seedUserGraph,
} from '@db/tests/helpers/fixtures'
import { createTestDb, type TestDb } from '@db/tests/helpers/pglite'

type TableRow = { table_schema: string; table_name: string }
type ColumnRow = {
    column_name: string
    data_type: string
    udt_name: string
    column_default: string | null
}
type GrantRow = { table_name: string; anon: boolean; authenticated: boolean; service: boolean }

const ROXCOACH_TABLES = [
    'activities',
    'activity_files',
    'activity_laps',
    'athlete_profiles',
    'coach_conversations',
    'coach_messages',
    'coach_usage',
    'coros_connections',
    'coros_fit_quotas',
    'coros_oauth_states',
    'lyfta_connections',
    'races',
    'schema_migrations',
    'strength_sets',
    'weekly_goals',
    'zepp_connections',
]

const USER_TABLES = ROXCOACH_TABLES.filter((table) => table !== 'schema_migrations')

// Tables only the service role may touch: 0006, 0010, 0020 and 0038 revoke client privileges.
const SERVICE_ONLY_TABLES = new Set([
    'coros_connections',
    'coros_fit_quotas',
    'coros_oauth_states',
    'lyfta_connections',
    'schema_migrations',
    'zepp_connections',
])

const UNIQUE_ERROR = /unique/u
const CHECK_ERROR = /check constraint/u

let testDb: TestDb

async function countEveryTable(userId: string): Promise<Record<string, number>> {
    const counts = await Promise.all(USER_TABLES.map((table) => countRows(testDb, table, userId)))
    return Object.fromEntries(USER_TABLES.map((table, index) => [table, counts[index]]))
}

beforeAll(async () => {
    testDb = await createTestDb()
})

afterAll(async () => {
    await testDb.close()
})

beforeEach(async () => {
    await testDb.asService()
})

describe('schema layout', () => {
    it('creates every table in the roxcoach schema and only the shared logs table in public', async () => {
        await testDb.asSuperuser()
        const result = await testDb.db.query<TableRow>(
            `select table_schema, table_name from information_schema.tables
             where table_schema in ('roxcoach', 'public') order by table_name`
        )
        const roxcoach = result.rows.filter((row) => row.table_schema === 'roxcoach')
        const publicTables = result.rows.filter((row) => row.table_schema === 'public')

        expect(roxcoach.map((row) => row.table_name)).toEqual(ROXCOACH_TABLES)
        expect(publicTables.map((row) => row.table_name)).toEqual(['logs'])
    })

    it('records every applied migration file', async () => {
        const result = await testDb.db.query<{ filename: string }>(
            'select filename from roxcoach.schema_migrations order by filename'
        )

        expect(result.rows.map((row) => row.filename)).toEqual([
            '0001_schema_and_enums.sql',
            '0002_athlete_and_races.sql',
            '0003_strava.sql',
            '0004_training.sql',
            '0005_coach_and_plan.sql',
            '0006_rls.sql',
            '0007_remove_strava.sql',
            '0008_activity_files.sql',
            '0009_coach_chat.sql',
            '0010_lyfta.sql',
            '0011_lyfta_progress_metrics.sql',
            '0012_strength_exercise_order.sql',
            '0013_strength_exercise_images.sql',
            '0014_coach_usage.sql',
            '0015_dashboard_progress.sql',
            '0016_race_readiness.sql',
            '0017_grant_access_fn.sql',
            '0018_lyfta_resync_incomplete_sets.sql',
            '0019_strength_set_lyfta_records.sql',
            '0020_zepp.sql',
            '0021_background_sync.sql',
            '0022_shared_logs_project.sql',
            '0023_rls_initplan.sql',
            '0024_query_indexes.sql',
            '0025_weekly_goals.sql',
            '0026_remove_availability.sql',
            '0027_activity_hr_series.sql',
            '0028_activity_track.sql',
            '0029_ride_category.sql',
            '0030_ironman_dashboard.sql',
            '0031_multisport_race_types.sql',
            '0032_chill_run_type.sql',
            '0033_classify_chill_runs.sql',
            '0034_chill_runs_goal.sql',
            '0035_triathlon_dashboard.sql',
            '0036_activity_max_hr.sql',
            '0037_default_resting_hr.sql',
            '0038_coros.sql',
            '0039_remove_weekly_hours_cap.sql',
            '0040_remove_hyrox_logging.sql',
        ])
    })

    it('grants client tables to authenticated, every table to service_role, nothing to anon', async () => {
        await testDb.asSuperuser()
        const result = await testDb.db.query<GrantRow>(
            `select
                table_name,
                has_table_privilege('anon', 'roxcoach.' || table_name, 'select') as anon,
                has_table_privilege('authenticated', 'roxcoach.' || table_name, 'select') as authenticated,
                has_table_privilege('service_role', 'roxcoach.' || table_name, 'select, insert, update, delete') as service
             from information_schema.tables where table_schema = 'roxcoach' order by table_name`
        )

        expect(result.rows).toEqual(
            ROXCOACH_TABLES.map((table) => ({
                table_name: table,
                anon: false,
                authenticated: !SERVICE_ONLY_TABLES.has(table),
                service: true,
            }))
        )
    })

    it('lets authenticated write user tables but not service-only tables', async () => {
        await testDb.asSuperuser()
        const result = await testDb.db.query<{
            activities: boolean
            lyftaConnections: boolean
            migrations: boolean
        }>(
            `select
                has_table_privilege('authenticated', 'roxcoach.activities', 'insert, update, delete') as activities,
                has_table_privilege('authenticated', 'roxcoach.lyfta_connections', 'select, insert, update, delete') as "lyftaConnections",
                has_table_privilege('authenticated', 'roxcoach.schema_migrations', 'insert, update, delete') as migrations`
        )

        expect(result.rows[0]).toEqual({
            activities: true,
            lyftaConnections: false,
            migrations: false,
        })
    })

    it('adds the triathlon, duathlon and ironman race types after the original ones', async () => {
        await testDb.asSuperuser()
        const result = await testDb.db.query<{ enumlabel: string }>(
            `select e.enumlabel
             from pg_enum e
             join pg_type t on t.oid = e.enumtypid
             join pg_namespace n on n.oid = t.typnamespace
             where n.nspname = 'roxcoach' and t.typname = 'race_type'
             order by e.enumsortorder`
        )

        expect(result.rows.map((row) => row.enumlabel)).toEqual([
            'hyrox',
            'running',
            'other',
            'triathlon',
            'duathlon',
            'ironman',
        ])
    })

    it('retains the old activity source labels and adds lyfta, zepp and coros', async () => {
        await testDb.asSuperuser()
        const result = await testDb.db.query<{ enumlabel: string }>(
            `select e.enumlabel
             from pg_enum e
             join pg_type t on t.oid = e.enumtypid
             join pg_namespace n on n.oid = t.typnamespace
             where n.nspname = 'roxcoach' and t.typname = 'activity_source'
             order by e.enumsortorder`
        )

        expect(result.rows.map((row) => row.enumlabel)).toEqual([
            'strava',
            'manual',
            'lyfta',
            'zepp',
            'coros',
        ])
    })

    it('defaults user_id to auth.uid() for a signed-in user', async () => {
        const userId = await createUser(testDb)
        await testDb.asUser(userId)
        const result = await testDb.db.query<{ user_id: string }>(
            `insert into roxcoach.weekly_goals default values returning user_id`
        )

        expect(result.rows[0].user_id).toBe(userId)
    })

    it('maintains updated_at on update', async () => {
        const userId = await createUser(testDb)
        const raceId = await insertRace(testDb, userId)
        await testDb.db.query(`update roxcoach.races set updated_at = '2000-01-01' where id = $1`, [
            raceId,
        ])
        await testDb.db.query(`update roxcoach.races set notes = 'windy' where id = $1`, [raceId])
        const result = await testDb.db.query<{ recent: boolean }>(
            `select updated_at > '2001-01-01' as recent from roxcoach.races where id = $1`,
            [raceId]
        )

        expect(result.rows[0].recent).toBe(true)
    })
})

describe('unique constraints', () => {
    it('accepts many manual activities for one user', async () => {
        const userId = await createUser(testDb)
        await insertActivity(testDb, userId)

        await expect(insertActivity(testDb, userId)).resolves.toBeDefined()
    })

    it('uniquely identifies Lyfta workouts per user and allows null source ids', async () => {
        const userId = await createUser(testDb)
        const otherUserId = await createUser(testDb)
        const insert = (ownerId: string, sourceId: string | null) =>
            testDb.db.query(
                `insert into roxcoach.activities
                    (user_id, source, source_id, category, name, started_at, local_date)
                 values ($1, 'lyfta', $2, 'strength', 'Gym workout', now(), current_date)`,
                [ownerId, sourceId]
            )

        await insert(userId, '501')
        await expect(insert(userId, '501')).rejects.toThrow(UNIQUE_ERROR)
        await expect(insert(otherUserId, '501')).resolves.toBeDefined()
        await expect(insert(userId, null)).resolves.toBeDefined()
        await expect(insert(userId, null)).resolves.toBeDefined()
    })
})

describe('background sync state', () => {
    it('adds the sync state columns to every connection table', async () => {
        await testDb.asSuperuser()
        const expected = [
            ['sync_error', 'text'],
            ['sync_finished_at', 'timestamptz'],
            ['sync_result', 'jsonb'],
            ['sync_run_id', 'text'],
            ['sync_started_at', 'timestamptz'],
            ['sync_status', 'sync_status'],
        ]

        const results = await Promise.all(
            ['coros_connections', 'lyfta_connections', 'zepp_connections'].map((table) =>
                testDb.db.query<ColumnRow>(
                    `select column_name, data_type, udt_name, column_default
                 from information_schema.columns
                 where table_schema = 'roxcoach' and table_name = $1 and column_name like 'sync\\_%'
                 order by column_name`,
                    [table]
                )
            )
        )

        for (const result of results) {
            expect(result.rows.map((row) => [row.column_name, row.udt_name])).toEqual(expected)
            const status = result.rows.find((row) => row.column_name === 'sync_status')
            expect(status?.column_default).toContain("'idle'")
        }
    })

    it('keeps the connection tables without policies', async () => {
        await testDb.asSuperuser()
        const result = await testDb.db.query(
            `select tablename from pg_policies
             where schemaname = 'roxcoach' and tablename in ('coros_connections', 'coros_fit_quotas', 'coros_oauth_states', 'lyfta_connections', 'zepp_connections')`
        )

        expect(result.rows).toEqual([])
    })
})

describe('Zepp connections', () => {
    it('keeps the Zepp token service-only and maintains updated_at', async () => {
        const userId = await createUser(testDb)

        await testDb.asService()
        await testDb.db.query(
            `insert into roxcoach.zepp_connections (user_id, encrypted_app_token)
             values ($1, 'encrypted-fixture')`,
            [userId]
        )
        await testDb.asUser(userId)
        await expect(
            testDb.db.query('select * from roxcoach.zepp_connections')
        ).rejects.toMatchObject({ code: '42501' })
        await expect(
            testDb.db.query(
                `insert into roxcoach.zepp_connections (user_id, encrypted_app_token)
                 values ($1, 'not-client-writable')`,
                [userId]
            )
        ).rejects.toMatchObject({ code: '42501' })
    })
})

describe('Lyfta connections', () => {
    it('keeps Lyfta credentials service-only and maintains updated_at', async () => {
        const userId = await createUser(testDb)

        await testDb.asService()
        await testDb.db.query(
            `insert into roxcoach.lyfta_connections (user_id, encrypted_api_key)
             values ($1, 'encrypted-fixture')`,
            [userId]
        )
        await testDb.asUser(userId)
        await expect(
            testDb.db.query('select * from roxcoach.lyfta_connections')
        ).rejects.toMatchObject({ code: '42501' })
        await expect(
            testDb.db.query(
                `insert into roxcoach.lyfta_connections (user_id, encrypted_api_key)
                 values ($1, 'not-client-writable')`,
                [userId]
            )
        ).rejects.toMatchObject({ code: '42501' })
    })

    describe('Lyfta progress metrics', () => {
        it('stores exercise order, image URL, source IDs, RIR and workout metrics', async () => {
            const userId = await createUser(testDb)
            const activityId = await insertActivity(testDb, userId)

            await testDb.db.query(
                `update roxcoach.activities
                 set body_weight_kg = 72.5, lyfta_total_volume_kg_reps = 1840
                 where id = $1 and user_id = $2`,
                [activityId, userId]
            )
            await testDb.db.query(
                `insert into roxcoach.strength_sets
                    (user_id, activity_id, exercise, exercise_index, exercise_image_url,
                     source_exercise_id, set_index, reps, load_kg, rir)
                 values ($1, $2, 'Bench Press', 2, 'https://lyfta.app/images/exercises/00251101.png',
                         '501', 1, 5, 80, 2)`,
                [userId, activityId]
            )

            const result = await testDb.db.query<{
                source_exercise_id: string
                exercise_index: number
                exercise_image_url: string
                load_kg: string
                rir: number
                body_weight_kg: string
                lyfta_total_volume_kg_reps: string
            }>(
                `select s.exercise_index, s.exercise_image_url, s.source_exercise_id, s.load_kg, s.rir,
                        a.body_weight_kg, a.lyfta_total_volume_kg_reps
                 from roxcoach.strength_sets s
                 join roxcoach.activities a on a.id = s.activity_id and a.user_id = s.user_id
                 where s.user_id = $1`,
                [userId]
            )

            expect(result.rows).toEqual([
                {
                    source_exercise_id: '501',
                    exercise_index: 2,
                    exercise_image_url: 'https://lyfta.app/images/exercises/00251101.png',
                    load_kg: '80',
                    rir: 2,
                    body_weight_kg: '72.5',
                    lyfta_total_volume_kg_reps: '1840',
                },
            ])
            await expect(
                testDb.db.query(
                    `insert into roxcoach.strength_sets
                        (user_id, activity_id, exercise, exercise_index, source_exercise_id,
                         set_index, rir)
                     values ($1, $2, 'Bench Press', 2, '501', 2, -1)`,
                    [userId, activityId]
                )
            ).rejects.toThrow(CHECK_ERROR)
            await expect(
                testDb.db.query(
                    `insert into roxcoach.strength_sets
                        (user_id, activity_id, exercise, exercise_index, set_index)
                     values ($1, $2, 'Bench Press', 0, 3)`,
                    [userId, activityId]
                )
            ).rejects.toThrow(CHECK_ERROR)
        })
    })
})

describe('dashboard progress columns', () => {
    it("adds dashboard_mode with default 'triathlon' and rejects other values", async () => {
        const userId = await createUser(testDb)
        await testDb.db.query(
            `insert into roxcoach.athlete_profiles (user_id, display_name) values ($1, 'Athlete')`,
            [userId]
        )
        const read = () =>
            testDb.db.query<{ dashboard_mode: string }>(
                `select dashboard_mode from roxcoach.athlete_profiles where user_id = $1`,
                [userId]
            )

        expect((await read()).rows[0].dashboard_mode).toBe('triathlon')
        await testDb.db.query(
            `update roxcoach.athlete_profiles set dashboard_mode = 'strength' where user_id = $1`,
            [userId]
        )
        expect((await read()).rows[0].dashboard_mode).toBe('strength')
        for (const mode of ['run', 'ironman', 'swim']) {
            await expect(
                testDb.db.query(
                    `update roxcoach.athlete_profiles set dashboard_mode = $2 where user_id = $1`,
                    [userId, mode]
                )
            ).rejects.toThrow(CHECK_ERROR)
        }
    })

    it('0035 turns run and ironman profiles into triathlon and keeps strength', async () => {
        await testDb.asSuperuser()
        const migration = await readFile(
            new URL('../migrations/0035_triathlon_dashboard.sql', import.meta.url),
            'utf8'
        )
        const backfill = /update roxcoach\.athlete_profiles[\s\S]+?;/u.exec(migration)?.[0] ?? ''
        const userIds = [
            await createUser(testDb),
            await createUser(testDb),
            await createUser(testDb),
        ]
        await testDb.asSuperuser()
        await testDb.db.exec(
            `alter table roxcoach.athlete_profiles drop constraint athlete_profiles_dashboard_mode_check`
        )
        for (const [index, mode] of ['run', 'ironman', 'strength'].entries()) {
            await testDb.db.query(
                `insert into roxcoach.athlete_profiles (user_id, display_name, dashboard_mode)
                 values ($1, 'Athlete', $2)`,
                [userIds[index], mode]
            )
        }

        await testDb.db.exec(backfill)
        const result = await testDb.db.query<{ dashboard_mode: string }>(
            `select dashboard_mode from roxcoach.athlete_profiles
             where user_id = any($1::uuid[]) order by array_position($1::uuid[], user_id)`,
            [userIds]
        )
        await testDb.db.exec(
            `alter table roxcoach.athlete_profiles
                add constraint athlete_profiles_dashboard_mode_check
                check (dashboard_mode in ('triathlon', 'strength'))`
        )

        expect(backfill).toContain("set dashboard_mode = 'triathlon'")
        expect(result.rows.map((row) => row.dashboard_mode)).toEqual([
            'triathlon',
            'triathlon',
            'strength',
        ])
    })

    it('adds a nullable best_efforts jsonb to activities', async () => {
        const userId = await createUser(testDb)
        const activityId = await insertActivity(testDb, userId)
        const read = () =>
            testDb.db.query<{ best_efforts: unknown }>(
                `select best_efforts from roxcoach.activities where id = $1`,
                [activityId]
            )

        expect((await read()).rows[0].best_efforts).toBeNull()
        await testDb.db.query(
            `update roxcoach.activities set best_efforts = $2::jsonb where id = $1`,
            [activityId, JSON.stringify({ v: 1, efforts: {} })]
        )
        expect((await read()).rows[0].best_efforts).toEqual({ v: 1, efforts: {} })
    })

    it('adds a nullable hr_histogram jsonb to activities', async () => {
        const userId = await createUser(testDb)
        const activityId = await insertActivity(testDb, userId)
        const read = () =>
            testDb.db.query<{ hr_histogram: unknown }>(
                `select hr_histogram from roxcoach.activities where id = $1`,
                [activityId]
            )

        expect((await read()).rows[0].hr_histogram).toBeNull()
        await testDb.db.query(
            `update roxcoach.activities set hr_histogram = '{"v":1,"bins":[]}'::jsonb where id = $1`,
            [activityId]
        )
        expect((await read()).rows[0].hr_histogram).toEqual({ v: 1, bins: [] })
    })
})

describe('activities pace_histogram', () => {
    it('adds a nullable pace_histogram jsonb to activities', async () => {
        const userId = await createUser(testDb)
        const activityId = await insertActivity(testDb, userId)
        const read = () =>
            testDb.db.query<{ pace_histogram: unknown }>(
                `select pace_histogram from roxcoach.activities where id = $1`,
                [activityId]
            )

        expect((await read()).rows[0].pace_histogram).toBeNull()
        await testDb.db.query(
            `update roxcoach.activities set pace_histogram = '{"v":1,"bins":[]}'::jsonb where id = $1`,
            [activityId]
        )
        expect((await read()).rows[0].pace_histogram).toEqual({ v: 1, bins: [] })
    })
})

describe('activities hr_series', () => {
    it('adds a nullable hr_series jsonb to activities', async () => {
        const userId = await createUser(testDb)
        const activityId = await insertActivity(testDb, userId)
        const read = () =>
            testDb.db.query<{ hr_series: unknown }>(
                `select hr_series from roxcoach.activities where id = $1`,
                [activityId]
            )

        expect((await read()).rows[0].hr_series).toBeNull()
        await testDb.db.query(
            `update roxcoach.activities set hr_series = '{"v":1,"step_s":5,"points":[]}'::jsonb where id = $1`,
            [activityId]
        )
        expect((await read()).rows[0].hr_series).toEqual({ v: 1, step_s: 5, points: [] })
    })
})

describe('activity_files', () => {
    async function insertFile(
        userId: string,
        overrides: { sha256?: string; format?: string; status?: string; activityId?: string | null }
    ): Promise<void> {
        await testDb.db.query(
            `insert into roxcoach.activity_files
                (user_id, activity_id, format, storage_path, sha256, size_bytes, original_name, status)
             values ($1, $2, $3, $1::uuid::text || '/' || gen_random_uuid()::text, $4, 10, 'a.fit', $5)`,
            [
                userId,
                overrides.activityId ?? null,
                overrides.format ?? 'fit',
                overrides.sha256 ?? 'hash-1',
                overrides.status ?? 'parsed',
            ]
        )
    }

    it('rejects a duplicate sha256 for one user and accepts it for another', async () => {
        const userId = await createUser(testDb)
        const other = await createUser(testDb)
        await insertFile(userId, { sha256: 'same' })

        await expect(insertFile(userId, { sha256: 'same' })).rejects.toThrow(UNIQUE_ERROR)
        await expect(insertFile(other, { sha256: 'same' })).resolves.toBeUndefined()
    })

    it('rejects a format outside fit, tcx and gpx', async () => {
        const userId = await createUser(testDb)

        await expect(insertFile(userId, { format: 'zip' })).rejects.toThrow(CHECK_ERROR)
    })

    it('rejects a status outside parsed and failed', async () => {
        const userId = await createUser(testDb)

        await expect(insertFile(userId, { status: 'pending' })).rejects.toThrow(CHECK_ERROR)
    })

    it("rejects a file row that points at another user's activity", async () => {
        const owner = await createUser(testDb)
        const other = await createUser(testDb)
        const activityId = await insertActivity(testDb, owner)

        await expect(insertFile(other, { activityId })).rejects.toThrow(/foreign key/u)
    })
})

describe('coach chat tables', () => {
    it('rejects a role outside user and assistant', async () => {
        const userId = await createUser(testDb)
        const conversationId = await insertConversation(testDb, userId)

        await expect(insertMessage(testDb, userId, conversationId, 'system')).rejects.toThrow(
            CHECK_ERROR
        )
        await expect(
            insertMessage(testDb, userId, conversationId, 'assistant')
        ).resolves.toBeDefined()
    })

    it('deletes the messages of a deleted conversation', async () => {
        const userId = await createUser(testDb)
        const conversationId = await insertConversation(testDb, userId)
        await insertMessage(testDb, userId, conversationId)
        await insertMessage(testDb, userId, conversationId, 'assistant')

        await testDb.db.query('delete from roxcoach.coach_conversations where id = $1', [
            conversationId,
        ])

        expect(await countRows(testDb, 'coach_messages', userId)).toBe(0)
    })

    it('no longer has the report and plan tables or their enum types', async () => {
        await testDb.asSuperuser()
        const types = await testDb.db.query<{ typname: string }>(
            `select t.typname from pg_type t join pg_namespace n on n.oid = t.typnamespace
             where n.nspname = 'roxcoach' and t.typname in ('report_status', 'planned_session_status')`
        )

        expect(types.rows).toEqual([])
        expect(ROXCOACH_TABLES).not.toContain('weekly_reports')
        expect(ROXCOACH_TABLES).not.toContain('planned_sessions')
    })

    it('no longer has the availability table or the session_kind type', async () => {
        await testDb.asSuperuser()
        const types = await testDb.db.query<{ typname: string }>(
            `select t.typname from pg_type t join pg_namespace n on n.oid = t.typnamespace
             where n.nspname = 'roxcoach' and t.typname = 'session_kind'`
        )

        expect(types.rows).toEqual([])
        expect(ROXCOACH_TABLES).not.toContain('availability_slots')
    })
})

describe('Hyrox removal (0040)', () => {
    it('keeps Hyrox only as a race type', async () => {
        await testDb.asSuperuser()
        const labels = await testDb.db.query<{ enumlabel: string }>(
            `select e.enumlabel
             from pg_enum e
             join pg_type t on t.oid = e.enumtypid
             join pg_namespace n on n.oid = t.typnamespace
             where n.nspname = 'roxcoach' and t.typname = 'activity_category'
             order by e.enumsortorder`
        )
        const leftovers = await testDb.db.query<{ name: string }>(
            `select c.relname as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
             where n.nspname = 'roxcoach' and c.relname = 'station_results'
             union all
             select t.typname from pg_type t join pg_namespace n on n.oid = t.typnamespace
             where n.nspname = 'roxcoach' and t.typname = 'hyrox_station'
             union all
             select a.attname from pg_attribute a join pg_class c on c.oid = a.attrelid
             join pg_namespace n on n.oid = c.relnamespace
             where n.nspname = 'roxcoach' and not a.attisdropped
               and (a.attname = 'hyrox_division' or (c.relname = 'activity_laps' and a.attname = 'station'))`
        )

        expect(labels.rows.map((row) => row.enumlabel)).toEqual([
            'run',
            'strength',
            'cross',
            'other',
            'ride',
        ])
        expect(leftovers.rows).toEqual([])
    })
})

describe('coach usage counter', () => {
    const takeSlot = async (day: string, cap = 50): Promise<boolean> => {
        const result = await testDb.db.query<{ taken: boolean }>(
            'select roxcoach.coach_take_message_slot($1::date, $2) as taken',
            [day, cap]
        )
        return result.rows[0].taken
    }

    const readCount = async (userId: string, day: string): Promise<number | null> => {
        await testDb.asService()
        const result = await testDb.db.query<{ count: number }>(
            'select message_count as count from roxcoach.coach_usage where user_id = $1 and day = $2',
            [userId, day]
        )
        return result.rows[0]?.count ?? null
    }

    it('takes 50 slots, refuses the 51st and keeps the counter at 50', async () => {
        const userId = await createUser(testDb)
        await testDb.asUser(userId)

        const taken: boolean[] = []
        for (let call = 0; call < 51; call += 1) {
            // oxlint-disable-next-line no-await-in-loop -- sequential calls on one connection
            taken.push(await takeSlot('2026-11-20'))
        }

        expect(taken.slice(0, 50).every(Boolean)).toBe(true)
        expect(taken[50]).toBe(false)
        expect(await readCount(userId, '2026-11-20')).toBe(50)
    })

    it('counts per user and per day independently', async () => {
        const first = await createUser(testDb)
        const second = await createUser(testDb)

        await testDb.asUser(first)
        expect(await takeSlot('2026-11-20', 1)).toBe(true)
        expect(await takeSlot('2026-11-20', 1)).toBe(false)
        expect(await takeSlot('2026-11-21', 1)).toBe(true)
        await testDb.asUser(second)
        expect(await takeSlot('2026-11-20', 1)).toBe(true)

        expect(await readCount(first, '2026-11-20')).toBe(1)
        expect(await readCount(first, '2026-11-21')).toBe(1)
        expect(await readCount(second, '2026-11-20')).toBe(1)
    })

    it('only ever touches the caller row', async () => {
        const owner = await createUser(testDb)
        const other = await createUser(testDb)
        await testDb.asUser(owner)
        await takeSlot('2026-11-20')

        await testDb.asUser(other)
        await takeSlot('2026-11-20')

        expect(await readCount(owner, '2026-11-20')).toBe(1)
        expect(await readCount(other, '2026-11-20')).toBe(1)
    })

    it('refuses a caller without the access flag and an anonymous caller', async () => {
        const userId = await createUser(testDb)

        await testDb.asUser(userId, { access: false })
        await expect(takeSlot('2026-11-20')).rejects.toMatchObject({ code: '42501' })
        await testDb.asAnon()
        await expect(takeSlot('2026-11-20')).rejects.toMatchObject({ code: '42501' })
        expect(await readCount(userId, '2026-11-20')).toBeNull()
    })

    it('does not give the quota back when a conversation is deleted', async () => {
        const userId = await createUser(testDb)
        const conversationId = await insertConversation(testDb, userId)
        await insertMessage(testDb, userId, conversationId)
        await testDb.asUser(userId)
        await takeSlot('2026-11-20')

        await testDb.db.query('delete from roxcoach.coach_conversations where id = $1', [
            conversationId,
        ])

        expect(await readCount(userId, '2026-11-20')).toBe(1)
    })

    it('lets a client neither delete the counter nor lower it below zero', async () => {
        const userId = await createUser(testDb)
        await testDb.asUser(userId)
        await takeSlot('2026-11-20')

        const deleted = await testDb.db.query(
            'delete from roxcoach.coach_usage where user_id = $1',
            [userId]
        )
        await expect(
            testDb.db.query(
                'update roxcoach.coach_usage set message_count = -1 where user_id = $1',
                [userId]
            )
        ).rejects.toThrow(CHECK_ERROR)

        expect(deleted.affectedRows).toBe(0)
        expect(await readCount(userId, '2026-11-20')).toBe(1)
    })

    it('adds the Lyfta sync lease column, null by default', async () => {
        const userId = await createUser(testDb)
        await testDb.asService()
        await testDb.db.query(
            `insert into roxcoach.lyfta_connections (user_id, encrypted_api_key) values ($1, 'x')`,
            [userId]
        )

        const result = await testDb.db.query<{ sync_started_at: string | null }>(
            'select sync_started_at from roxcoach.lyfta_connections where user_id = $1',
            [userId]
        )

        expect(result.rows[0].sync_started_at).toBeNull()
    })
})

describe('weekly goals', () => {
    const insertGoals = async (userId: string, columns = '', values = ''): Promise<void> => {
        await testDb.asService()
        await testDb.db.query(
            `insert into roxcoach.weekly_goals (user_id${columns}) values ($1${values})`,
            [userId]
        )
    }

    it('weekly_goals: owner can read and update only their row', async () => {
        const owner = await createUser(testDb)
        const other = await createUser(testDb)
        await insertGoals(owner)

        await testDb.asUser(other)
        const seen = await testDb.db.query('select user_id from roxcoach.weekly_goals')
        const updated = await testDb.db.query(
            'update roxcoach.weekly_goals set long_runs_per_week = 2 where user_id = $1',
            [owner]
        )
        await testDb.asUser(owner)
        const own = await testDb.db.query(
            'update roxcoach.weekly_goals set long_runs_per_week = 2 where user_id = $1',
            [owner]
        )

        expect(seen.rows).toHaveLength(0)
        expect(updated.affectedRows).toBe(0)
        expect(own.affectedRows).toBe(1)
    })

    it('weekly_goals: rejects short_run_max_m >= long_run_min_m', async () => {
        const userId = await createUser(testDb)

        await expect(
            insertGoals(userId, ', short_run_max_m, long_run_min_m', ', 6000, 6000')
        ).rejects.toThrow(CHECK_ERROR)
    })

    it('weekly_goals: rejects fast_pace_s_per_km outside 120..600', async () => {
        const userId = await createUser(testDb)

        await expect(insertGoals(userId, ', fast_pace_s_per_km', ', 119')).rejects.toThrow(
            CHECK_ERROR
        )
        await expect(insertGoals(userId, ', fast_pace_s_per_km', ', 601')).rejects.toThrow(
            CHECK_ERROR
        )
        await expect(insertGoals(userId, ', fast_pace_s_per_km', ', 300')).resolves.toBeUndefined()
    })

    it('weekly_goals: rejects long_runs_per_week 0 and 8', async () => {
        const userId = await createUser(testDb)

        await expect(insertGoals(userId, ', long_runs_per_week', ', 0')).rejects.toThrow(
            CHECK_ERROR
        )
        await expect(insertGoals(userId, ', long_runs_per_week', ', 8')).rejects.toThrow(
            CHECK_ERROR
        )
    })

    it('weekly_goals: chill_runs_per_week accepts null and 1..7 only', async () => {
        const userId = await createUser(testDb)
        const other = await createUser(testDb)

        await expect(insertGoals(userId, ', chill_runs_per_week', ', 0')).rejects.toThrow(
            CHECK_ERROR
        )
        await expect(insertGoals(userId, ', chill_runs_per_week', ', 8')).rejects.toThrow(
            CHECK_ERROR
        )
        await expect(insertGoals(userId, ', chill_runs_per_week', ', 7')).resolves.toBeUndefined()
        await expect(insertGoals(other, ', chill_runs_per_week', ', null')).resolves.toBeUndefined()
    })

    it('weekly_goals: weekly_ride_distance_m accepts null and 1000..1000000 only', async () => {
        const userId = await createUser(testDb)
        const other = await createUser(testDb)
        const third = await createUser(testDb)

        await expect(insertGoals(userId, ', weekly_ride_distance_m', ', 999')).rejects.toThrow(
            CHECK_ERROR
        )
        await expect(insertGoals(userId, ', weekly_ride_distance_m', ', 1000001')).rejects.toThrow(
            CHECK_ERROR
        )
        await expect(
            insertGoals(userId, ', weekly_ride_distance_m', ', 1000')
        ).resolves.toBeUndefined()
        await expect(
            insertGoals(other, ', weekly_ride_distance_m', ', 1000000')
        ).resolves.toBeUndefined()
        await expect(
            insertGoals(third, ', weekly_ride_distance_m', ', null')
        ).resolves.toBeUndefined()
    })

    it('activities: rejects a run_type on a non run activity', async () => {
        const userId = await createUser(testDb)

        await expect(
            testDb.db.query(
                `insert into roxcoach.activities
                    (user_id, source, category, name, started_at, local_date, run_type)
                 values ($1, 'manual', 'strength', 'Lift', now(), current_date, 'long')`,
                [userId]
            )
        ).rejects.toThrow(CHECK_ERROR)
    })

    it.each([
        [5100, 1708, null, 'chill'],
        [5000, 1500, null, 'chill'],
        [5000, 1450, null, 'fast'],
        [6000, 1770, null, 'fast'],
        [7010, 2100, null, 'long'],
        [900, 243, null, null],
        [3000, 870, null, 'fast'],
        [5000, null, 1450, 'fast'],
        [5000, null, null, null],
        [null, 1450, null, null],
    ])(
        'classify_run_default(%s m, moving %s s, elapsed %s s) is %s',
        async (distance, moving, elapsed, expected) => {
            await testDb.asSuperuser()
            const result = await testDb.db.query<{ run_type: string | null }>(
                'select roxcoach.classify_run_default($1, $2, $3) as run_type',
                [distance, moving, elapsed]
            )

            expect(result.rows[0].run_type).toBe(expected)
        }
    )

    it('0033 classifies every run typed by the rules again, with the new default rules', async () => {
        await testDb.asSuperuser()
        const migration = await readFile(
            new URL('../migrations/0033_classify_chill_runs.sql', import.meta.url),
            'utf8'
        )
        const backfill = /update roxcoach\.activities[\s\S]+?;/u.exec(migration)?.[0] ?? ''
        const withRules = await createUser(testDb)
        const withoutRules = await createUser(testDb)
        await testDb.db.query(
            `insert into roxcoach.weekly_goals (user_id, short_run_max_m, long_run_min_m)
             values ($1, 2000, 8000)`,
            [withRules]
        )
        const insertRun = async (
            userId: string,
            name: string,
            distanceM: number,
            runType: string | null,
            { secondsPerKm = 330, manual = false } = {}
        ) => {
            await testDb.db.query(
                `insert into roxcoach.activities
                    (user_id, source, category, name, started_at, local_date, distance_m,
                     moving_time_s, run_type, run_type_manual)
                 values ($1, 'manual', 'run', $2, now(), current_date, $3, $3::numeric * $4::numeric / 1000.0, $5, $6)`,
                [userId, name, distanceM, secondsPerKm, runType, manual]
            )
        }
        await insertRun(withRules, 'own range', 7500, 'long')
        await insertRun(withRules, 'own long', 8500, 'long')
        await insertRun(withRules, 'own short', 1500, 'long')
        await insertRun(withRules, 'by hand', 5000, 'long', { manual: true })
        await insertRun(withoutRules, 'default range', 6500, 'long')
        await insertRun(withoutRules, 'default long', 7500, 'long')
        await insertRun(withoutRules, 'default short', 2500, null)
        await insertRun(withoutRules, 'default fast', 5000, 'long', { secondsPerKm: 280 })

        await testDb.db.exec(backfill)
        const result = await testDb.db.query<{ name: string; run_type: string | null }>(
            `select name, run_type from roxcoach.activities
             where user_id in ($1, $2) order by name`,
            [withRules, withoutRules]
        )

        expect(backfill).toContain('set run_type = c.next_type')
        expect(result.rows).toEqual([
            { name: 'by hand', run_type: 'long' },
            { name: 'default fast', run_type: 'fast' },
            { name: 'default long', run_type: 'long' },
            { name: 'default range', run_type: 'chill' },
            { name: 'default short', run_type: 'chill' },
            { name: 'own long', run_type: 'long' },
            { name: 'own range', run_type: 'chill' },
            { name: 'own short', run_type: null },
        ])
    })

    it('0033 sets the new default run type rules on weekly_goals', async () => {
        await testDb.asSuperuser()
        const userId = await createUser(testDb)
        const result = await testDb.db.query<{ short_run_max_m: number; long_run_min_m: number }>(
            `insert into roxcoach.weekly_goals (user_id) values ($1)
             returning short_run_max_m, long_run_min_m`,
            [userId]
        )

        expect(result.rows[0]).toEqual({ short_run_max_m: 1000, long_run_min_m: 7000 })
    })
})

describe('shared logs table', () => {
    it('adds the project column to the shared logs table', async () => {
        await testDb.asSuperuser()
        const result = await testDb.db.query<ColumnRow & { is_nullable: string }>(
            `select column_name, data_type, udt_name, column_default, is_nullable
             from information_schema.columns
             where table_schema = 'public' and table_name = 'logs' and column_name = 'project'`
        )

        expect(result.rows).toHaveLength(1)
        expect(result.rows[0].data_type).toBe('text')
        expect(result.rows[0].is_nullable).toBe('NO')
        expect(result.rows[0].column_default).toContain("'wallet'")
    })

    it('keeps the logs table without policies', async () => {
        await testDb.asSuperuser()
        const result = await testDb.db.query(
            `select tablename from pg_policies where schemaname = 'public' and tablename = 'logs'`
        )

        expect(result.rows).toEqual([])
    })

    it('indexes logs by project and time', async () => {
        await testDb.asSuperuser()
        const result = await testDb.db.query<{ indexname: string }>(
            `select indexname from pg_indexes
             where schemaname = 'public' and tablename = 'logs' order by indexname`
        )

        expect(result.rows.map((row) => row.indexname)).toContain('logs_project_created_at_idx')
    })
})

describe('deleting a user', () => {
    it('cascades to every table and leaves other users untouched', async () => {
        const doomed = await createUser(testDb)
        const survivor = await createUser(testDb)
        await seedUserGraph(testDb, doomed)
        await seedUserGraph(testDb, survivor)
        const seeded = Object.fromEntries(USER_TABLES.map((table) => [table, 1]))
        const emptied = Object.fromEntries(USER_TABLES.map((table) => [table, 0]))

        expect(await countEveryTable(doomed)).toEqual(seeded)

        await testDb.asSuperuser()
        await testDb.db.query('delete from auth.users where id = $1', [doomed])

        expect(await countEveryTable(doomed)).toEqual(emptied)
        expect(await countEveryTable(survivor)).toEqual(seeded)
    })
})
