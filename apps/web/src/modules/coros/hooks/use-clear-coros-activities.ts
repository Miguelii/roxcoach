'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRefreshActivityPages } from '@/hooks/use-refresh-activity-pages'
import { invalidateEnduranceQueries } from '@/lib/invalidate-endurance-queries'
import { useTRPC } from '@/lib/trpc'
import { messageForCorosError } from '@/modules/coros/utils/coros-ui.utils'

export function useClearCorosActivities() {
    const trpc = useTRPC()
    const queryClient = useQueryClient()
    const mutation = useMutation(trpc.coros.clearActivities.mutationOptions())
    const refreshActivityPages = useRefreshActivityPages()
    const [open, setOpen] = useState(false)
    const [clearing, setClearing] = useState(false)

    const clear = async () => {
        if (clearing) return
        setClearing(true)
        try {
            const { deleted } = await mutation.mutateAsync()
            setOpen(false)
            refreshActivityPages()
            toast.success(`Cleared ${deleted} COROS ${deleted === 1 ? 'activity' : 'activities'}.`)
            await Promise.all([
                queryClient.invalidateQueries(trpc.coros.getActivityCount.queryFilter()),
                queryClient.invalidateQueries(trpc.coros.getConnectionStatus.queryFilter()),
                invalidateEnduranceQueries(queryClient, trpc),
            ])
        } catch (cause) {
            toast.error(
                messageForCorosError({ message: cause instanceof Error ? cause.message : '' })
            )
        } finally {
            mutation.reset()
            setClearing(false)
        }
    }

    return { open, setOpen, clearing, clear }
}
