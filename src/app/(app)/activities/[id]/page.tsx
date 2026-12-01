import type { Metadata } from 'next'
import { connection } from 'next/server'
import { cache, Suspense } from 'react'
import { z } from 'zod'
import { createCaller } from '@/_bff/trpc/caller'
import { Skeleton } from '@/components/ui/skeleton'
import { ActivityDetail } from '@/modules/activity/activity-detail'
import { capitalizeFirstLetter } from '@/lib/utils'

type Props = PageProps<'/activities/[id]'>

const activityIdSchema = z.uuid()

const loadActivity = cache(async (id: string) => {
    await connection()
    const caller = await createCaller()
    return caller.training.getActivity({ id })
})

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
