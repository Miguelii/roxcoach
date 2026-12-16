import type { QueryClient } from '@tanstack/react-query'
import type { useTRPC } from '@/lib/trpc'

type Trpc = ReturnType<typeof useTRPC>

export const invalidateRaceQueries = (queryClient: QueryClient, trpc: Trpc) => {
    void queryClient.invalidateQueries(trpc.training.getCalendar.queryFilter())
    void queryClient.invalidateQueries(trpc.training.getRunProgress.queryFilter())
    void queryClient.invalidateQueries(trpc.training.getTriathlonProgress.queryFilter())
    void queryClient.invalidateQueries(trpc.training.getPersonalBests.queryFilter())
    void queryClient.invalidateQueries(trpc.races.list.queryFilter())
}
