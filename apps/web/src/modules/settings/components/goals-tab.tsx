'use client'

import { toast } from 'sonner'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { WeeklyGoals } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import { Skeleton } from '@/components/ui/skeleton'
import { useRefreshActivityPages } from '@/hooks/use-refresh-activity-pages'
import { useTRPC } from '@/lib/trpc'
import { GoalsForm } from '@/modules/settings/components/goals-form'
import { toGoalsFormValues } from '@/modules/settings/hooks/use-goals-form'

const savedMessage = (reclassified: number) => {
    if (reclassified === 0) return 'Goals saved'
    return `Goals saved. ${reclassified} ${reclassified === 1 ? 'run' : 'runs'} reclassified.`
}

export function GoalsTab() {
    const trpc = useTRPC()
    const query = useQuery(
        trpc.athlete.getWeeklyGoals.queryOptions(undefined, {
            meta: { errorMessage: 'Could not load your goals.' },
        })
    )
    const queryClient = useQueryClient()
    const save = useMutation(trpc.athlete.saveWeeklyGoals.mutationOptions())
    const refreshActivityPages = useRefreshActivityPages()

    if (query.isPending) return <Skeleton data-testid="goals-loading" className="h-96 max-w-xl" />
    if (query.data === undefined) return null

    const onSubmit = async (values: WeeklyGoals) => {
        let reclassified: number
        try {
            reclassified = (await save.mutateAsync(values)).reclassified
        } catch (error) {
            toast.error('Could not save your goals. Try again.')
            throw error
        }
        toast.success(savedMessage(reclassified))
        void queryClient.invalidateQueries(trpc.athlete.getWeeklyGoals.queryFilter())
        void queryClient.invalidateQueries(trpc.training.getCalendar.queryFilter())
        void queryClient.invalidateQueries(trpc.training.getRunProgress.queryFilter())
        void queryClient.invalidateQueries(trpc.training.getActivity.queryFilter())
        // Activity pages read no goals, only the run types that a rules change reclassifies.
        if (reclassified > 0) refreshActivityPages()
    }

    return <GoalsForm defaults={toGoalsFormValues(query.data)} onSubmit={onSubmit} />
}
