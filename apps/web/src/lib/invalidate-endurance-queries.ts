import type { QueryClient } from '@tanstack/react-query'
import type { useTRPC } from '@/lib/trpc'

type Trpc = ReturnType<typeof useTRPC>

export const invalidateEnduranceQueries = (queryClient: QueryClient, trpc: Trpc) =>
    Promise.all([
        queryClient.invalidateQueries(trpc.training.getCalendar.queryFilter()),
        queryClient.invalidateQueries(trpc.training.listRuns.queryFilter()),
        queryClient.invalidateQueries(trpc.training.getRunProgress.queryFilter()),
        queryClient.invalidateQueries(trpc.training.getRideProgress.queryFilter()),
        queryClient.invalidateQueries(trpc.training.getPersonalBests.queryFilter()),
    ])
