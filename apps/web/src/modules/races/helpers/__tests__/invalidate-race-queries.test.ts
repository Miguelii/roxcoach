import { describe, expect, it, vi } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { fakeTrpc } from '@/lib/__mocks__/trpc'
import { invalidateRaceQueries } from '@/modules/races/helpers/invalidate-race-queries'

describe('invalidateRaceQueries', () => {
    it('refreshes the calendar, the running progress, the next event, personal bests and the race list', () => {
        const queryClient = new QueryClient()
        const spy = vi.spyOn(queryClient, 'invalidateQueries')
        invalidateRaceQueries(queryClient, fakeTrpc)
        const filters = spy.mock.calls.map(([filter]) => filter)
        expect(filters).toEqual([
            fakeTrpc.training.getCalendar.queryFilter(),
            fakeTrpc.training.getRunProgress.queryFilter(),
            fakeTrpc.training.getNextRace.queryFilter(),
            fakeTrpc.training.getPersonalBests.queryFilter(),
            fakeTrpc.races.list.queryFilter(),
        ])
    })
})
