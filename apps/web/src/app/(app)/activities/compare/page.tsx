import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { dehydrate, HydrationBoundary } from '@tanstack/react-query'
import { getServerTrpc } from '@/lib/trpc-server'
import { CompareRuns, CompareRunsLoading } from '@/modules/compare-runs/compare-runs'
import { comparedIds, loadCompareSearchParams } from '@/modules/compare-runs/constants'

type Props = PageProps<'/activities/compare'>

type ReadOutcome = 'run' | 'not-a-run' | 'failed'

export const metadata: Metadata = { title: 'Compare runs' }

export default function CompareRunsPage({ searchParams }: Props) {
    return (
        <main className="main-container-lg">
            <Suspense fallback={<CompareRunsLoading />}>
                <PrefetchedCompareRuns searchParams={searchParams} />
            </Suspense>
        </main>
    )
}

async function PrefetchedCompareRuns({ searchParams }: Pick<Props, 'searchParams'>) {
    // The procedures run on Effect, whose clock reads `Date.now()`, so wait for the real request
    // first.
    await connection()
    const ids = comparedIds(await loadCompareSearchParams(searchParams))
    if (ids === null) notFound()

    const { queryClient, trpc } = getServerTrpc()
    const readRun = (id: string): Promise<ReadOutcome> =>
        queryClient
            .query(trpc.training.getActivity.queryOptions({ id }))
            .then((found) => (found?.activity.category === 'run' ? 'run' : 'not-a-run'))
            .catch(() => 'failed')

    const chosenIds = [ids.first, ids.second].filter((id) => id !== null)
    const [outcomes] = await Promise.all([
        Promise.all(chosenIds.map((id) => readRun(id))),
        chosenIds.length < 2
            ? queryClient.query(trpc.training.listRuns.queryOptions()).catch(() => null)
            : null,
    ])
    if (outcomes.includes('not-a-run')) notFound()

    return (
        <HydrationBoundary state={dehydrate(queryClient)}>
            <CompareRuns />
        </HydrationBoundary>
    )
}
