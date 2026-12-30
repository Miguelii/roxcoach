import type { Metadata } from 'next'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { createCaller } from '@roxcoach/bff/trpc/caller'
import { SyncApiClientEnv } from '@roxcoach/env/sync-api-client.env'
import { LogsExplorer } from '@/modules/logs/components/logs-explorer'
import { logsSearchParamsCache } from '@/modules/logs/constants/logs-search-params.constants'
import { LogsSkeleton } from '@/modules/logs/components/logs-skeleton'
import { MAX_SEARCH_LENGTH } from '@/modules/logs/constants/logs-ui.constants'
import { SyncEngineLinks } from '@/modules/logs/components/sync-engine-links'
import { PageTitle } from '@/components/ui/page-title'

type Props = PageProps<'/logs'>

type LogsContentProps = Pick<Props, 'searchParams'>

export const metadata: Metadata = { title: 'Logs' }

export default function LogsPage({ searchParams }: Props) {
    return (
        <main className="main-container-lg">
            <div className="space-y-6">
                <div className="space-y-2">
                    <PageTitle>Logs</PageTitle>
                    <SyncEngineLinks syncApiUrl={SyncApiClientEnv.SYNC_API_URL} />
                </div>
                <Suspense fallback={<LogsSkeleton />}>
                    <LogsContent searchParams={searchParams} />
                </Suspense>
            </div>
        </main>
    )
}

async function LogsContent({ searchParams }: LogsContentProps) {
    // The logs are fresh by definition and the fetch time anchors the histogram window.
    await connection()
    const [caller, { range, search }] = await Promise.all([
        createCaller(),
        logsSearchParamsCache.parse(searchParams),
    ])
    const fetchedAt = new Date().toISOString()
    const { logs, isTruncated } = await caller.logs.getAll({
        range,
        search: search.slice(0, MAX_SEARCH_LENGTH) || undefined,
    })

    return (
        <LogsExplorer logs={logs} isTruncated={isTruncated} range={range} fetchedAt={fetchedAt} />
    )
}
