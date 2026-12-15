// Run with: pnpm dlx tsx --conditions=react-server tools/backfill-best-efforts.ts <user_id>
// Recomputes the best efforts of every run of that user that has a track and no best efforts of the
// current catalog version. Run it once after applying migration 0035. It is safe to rerun: only
// runs still missing current best efforts are touched. Output is the counts and one line per
// failure with the activity id and error code only.

import { fileURLToPath } from 'node:url'
import { loadEnvConfig } from '@next/env'
import { formatBackfillOutput, parseUserIdArg } from './backfill-histograms'

export async function runBackfillBestEfforts(arg: string | undefined) {
    const parsed = parseUserIdArg(arg)
    if (!parsed.ok) {
        console.log('Usage: backfill-best-efforts.ts <user_id> (the athlete user id, a uuid)')
        process.exitCode = 1
        return
    }
    loadEnvConfig(fileURLToPath(new URL('../', import.meta.url)))
    const { Effect } = await import('effect')
    const { createDBAdminClient } = await import('@roxcoach/bff/core/db/admin')
    const { backfillBestEfforts } =
        await import('@roxcoach/bff/modules/training/services/backfill-best-efforts.service')

    const summary = await Effect.runPromise(
        backfillBestEfforts(createDBAdminClient(), parsed.userId)
    )
    for (const line of formatBackfillOutput(summary)) console.log(line)
    if (summary.failed > 0) process.exitCode = 1
}

if (process.argv[1]?.endsWith('backfill-best-efforts.ts'))
    void runBackfillBestEfforts(process.argv[2])
