// Run with: pnpm dlx tsx --conditions=react-server tools/backfill-best-efforts.ts <user_id | --all>
// Recomputes the best efforts of every run and ride of that user (or of every athlete) that has a
// track and no best efforts of the current catalog version of its sport. Run it once after applying
// migration 0035 and once after the release of the ride distances. It is safe to rerun: only the
// activities still missing current best efforts are touched. Output is the counts and one line per
// failure with the activity id and error code only.

import { fileURLToPath } from 'node:url'
import { loadEnvConfig } from '@next/env'
import { formatBackfillOutput, parseUserIdArg } from './backfill-histograms'

type BackfillSummary = Parameters<typeof formatBackfillOutput>[0]

const USAGE =
    'Usage: backfill-best-efforts.ts <user_id | --all> (an athlete user id, a uuid, or every athlete)'

const ALL_ATHLETES_FLAG = '--all'

export async function runBackfillBestEfforts(arg: string | undefined) {
    const all = arg === ALL_ATHLETES_FLAG
    const parsed = parseUserIdArg(arg)
    if (!all && !parsed.ok) {
        console.log(USAGE)
        process.exitCode = 1
        return
    }
    loadEnvConfig(fileURLToPath(new URL('../', import.meta.url)))
    const { Effect } = await import('effect')
    const { createDBAdminClient } = await import('@roxcoach/bff/core/db/admin')
    const { backfillBestEfforts } =
        await import('@roxcoach/bff/modules/training/services/backfill-best-efforts.service')
    const { listAthleteUserIds } =
        await import('@roxcoach/bff/modules/athlete/services/list-athlete-user-ids.service')

    const client = createDBAdminClient()
    const userIds = parsed.ok
        ? [parsed.userId]
        : await Effect.runPromise(listAthleteUserIds(client))
    const failed = await backfillAthletes(userIds, (userId) =>
        Effect.runPromise(backfillBestEfforts(client, userId))
    )
    if (failed) process.exitCode = 1
}

export async function backfillAthletes(
    userIds: string[],
    backfill: (userId: string) => Promise<BackfillSummary>
) {
    let failed = false
    for (const userId of userIds) {
        console.log(`user ${userId}`)
        try {
            const summary = await backfill(userId)
            for (const line of formatBackfillOutput(summary)) console.log(line)
            if (summary.failed > 0) failed = true
        } catch {
            console.log('failed: could not read the runs of this user')
            failed = true
        }
    }
    return failed
}

if (process.argv[1]?.endsWith('backfill-best-efforts.ts'))
    void runBackfillBestEfforts(process.argv[2])
