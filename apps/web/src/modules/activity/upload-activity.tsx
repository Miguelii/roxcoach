'use client'

import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { useTRPC } from '@/lib/trpc'
import { UploadActivityDrawer } from '@/modules/dashboard/upload-activity-drawer'

export function UploadActivity() {
    const trpc = useTRPC()
    const queryClient = useQueryClient()
    return (
        <UploadActivityDrawer
            onUploaded={() => {
                toast.success('Activity uploaded')
                void queryClient.invalidateQueries(trpc.athlete.getProfile.queryFilter())
                void queryClient.invalidateQueries(trpc.training.getCalendar.queryFilter())
                void queryClient.invalidateQueries(trpc.training.listRuns.queryFilter())
                void queryClient.invalidateQueries(trpc.training.getRunProgress.queryFilter())
                void queryClient.invalidateQueries(trpc.training.getStrengthProgress.queryFilter())
                void queryClient.invalidateQueries(trpc.training.getTriathlonProgress.queryFilter())
                void queryClient.invalidateQueries(trpc.training.getPersonalBests.queryFilter())
            }}
        />
    )
}
