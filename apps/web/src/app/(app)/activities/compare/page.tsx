import type { Metadata } from 'next'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { dehydrate, HydrationBoundary } from '@tanstack/react-query'
import { getServerTrpc } from '@/lib/trpc-server'
import { requireRuns, requireValidIds } from '@/modules/compare-runs/helpers/compare-access'
import { CompareRuns, CompareRunsLoading } from '@/modules/compare-runs/components/compare-runs'
import { loadCompareSearchParams } from '@/modules/compare-runs/constants/compare-runs.constants'

type Props = PageProps<'/activities/compare'>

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
    const ids = requireValidIds(await loadCompareSearchParams(searchParams))
    const { queryClient, trpc } = getServerTrpc()
    const hasEmptySlot = ids.first === null || ids.second === null

    await Promise.all([
        requireRuns(ids, (id) => queryClient.query(trpc.training.getActivity.queryOptions({ id }))),
        hasEmptySlot
            ? queryClient.query(trpc.training.listRuns.queryOptions()).catch(() => null)
            : null,
    ])

    return (
        <HydrationBoundary state={dehydrate(queryClient)}>
            <CompareRuns />
        </HydrationBoundary>
    )
}
