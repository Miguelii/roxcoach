import type { Metadata } from 'next'
import { cacheLife } from 'next/cache'
import { Suspense } from 'react'
import { z } from 'zod'
import { createCaller } from '@roxcoach/bff/trpc/caller'
import { Skeleton } from '@/components/ui/skeleton'
import { ActivityDetail } from '@/modules/activity/components/activity-detail'
import { capitalizeFirstLetter } from '@/lib/utils'

type Props = PageProps<'/activities/[id]'>

const activityIdSchema = z.uuid()

async function loadActivity(id: string) {
    'use cache: private'
    cacheLife({ stale: 300 })
    const caller = await createCaller()
    return caller.training.getActivity({ id })
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { id } = await params
    if (!activityIdSchema.safeParse(id).success) return { title: 'Activity' }

    const result = await loadActivity(id)

    const title = result?.activity.name ?? 'Activity'

    return { title: capitalizeFirstLetter(title) }
}

export default function ActivityPage({ params }: Props) {
    return (
        <main className="main-container-lg">
            <Suspense fallback={<ActivitySkeleton />}>
                <ActivityDetail params={params} load={loadActivity} />
            </Suspense>
        </main>
    )
}

function ActivitySkeleton() {
    return (
        <>
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-16 w-2/3" />
            <Skeleton className="h-24 rounded-[var(--radius-surface-inner)]" />
            <Skeleton className="h-64 rounded-[var(--radius-surface-inner)]" />
        </>
    )
}
