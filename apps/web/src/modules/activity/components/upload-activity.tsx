'use client'

import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { invalidateEnduranceQueries } from '@/lib/invalidate-endurance-queries'
import { useTRPC } from '@/lib/trpc'
import { UploadActivityDrawer } from '@/modules/dashboard/components/upload-activity-drawer'

export function UploadActivity() {
    const trpc = useTRPC()
    const queryClient = useQueryClient()
    return (
        <UploadActivityDrawer
            onUploaded={() => {
                toast.success('Activity uploaded')
                void queryClient.invalidateQueries(trpc.athlete.getProfile.queryFilter())
                void queryClient.invalidateQueries(trpc.training.getStrengthProgress.queryFilter())
                void invalidateEnduranceQueries(queryClient, trpc)
            }}
        />
    )
}
