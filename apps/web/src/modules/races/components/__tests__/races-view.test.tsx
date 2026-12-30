import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { RaceDTO } from '@roxcoach/bff/modules/races/types'
import type { ProfileDTO } from '@roxcoach/bff/modules/athlete/types'
import { HYROX_RACE } from '@/modules/races/__fixtures__/fixtures'
import { RacesView } from '@/modules/races/components/races-view'
import type { TrpcKeyed } from '@/lib/__mocks__/trpc-path'

type QueryState<Data> = {
    data: Data | undefined
    isPending: boolean
    isError: boolean
    isFetching: boolean
    refetch: () => Promise<void>
}

type RacesManagerProps = {
    races: RaceDTO[]
    today: string
}

const mocks = vi.hoisted(() => {
    const profile: QueryState<ProfileDTO> = {
        data: {
            displayName: '',
            timezone: 'UTC',
            maxHr: null,
            restingHr: null,
            notes: null,
            dashboardMode: 'triathlon',
        },
        isPending: false,
        isError: false,
        isFetching: false,
        refetch: () => Promise.resolve(),
    }
    const races: QueryState<RaceDTO[]> = {
        data: [],
        isPending: false,
        isError: false,
        isFetching: false,
        refetch: () => Promise.resolve(),
    }
    return { profile, races }
})

vi.mock('@/lib/trpc', () => import('@/lib/__mocks__/trpc'))
vi.mock('@tanstack/react-query', async (importOriginal) => {
    const { routeTrpc } = await import('@/lib/__mocks__/trpc-path')
    return {
        ...(await importOriginal<typeof import('@tanstack/react-query')>()),
        useQuery: (options: TrpcKeyed) =>
            routeTrpc(
                {
                    'athlete.getProfile': () => mocks.profile,
                    'races.list': () => mocks.races,
                },
                options
            ),
    }
})

vi.mock('@/modules/races/components/races-manager', () => ({
    RacesManager: ({ races, today }: RacesManagerProps) => (
        <div data-testid="races-manager" data-race-count={races.length} data-today={today} />
    ),
}))

describe('RacesView', () => {
    beforeEach(() => {
        mocks.profile.data = {
            displayName: '',
            timezone: 'UTC',
            maxHr: null,
            restingHr: null,
            notes: null,
            dashboardMode: 'triathlon',
        }
        mocks.profile.isPending = false
        mocks.profile.isError = false
        mocks.profile.isFetching = false
        mocks.races.data = [HYROX_RACE]
        mocks.races.isPending = false
        mocks.races.isError = false
        mocks.races.isFetching = false
    })

    it('keeps cached races visible during a background refetch', () => {
        mocks.profile.isFetching = true
        mocks.races.isFetching = true

        render(<RacesView />)

        const manager = screen.getByTestId('races-manager')
        expect(manager.dataset.raceCount).toBe('1')
        expect(screen.queryByTestId('races-loading')).toBeNull()
    })

    it('shows the loading skeleton before the first query results arrive', () => {
        mocks.profile.data = undefined
        mocks.profile.isPending = true
        mocks.races.data = undefined
        mocks.races.isPending = true

        render(<RacesView />)

        expect(screen.getByTestId('races-loading')).toBeInTheDocument()
    })
})
