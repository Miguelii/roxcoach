import type { EnduranceSport } from '@roxcoach/bff/core/constants/progress.constants'

type SportCopy = {
    session: string
    sessions: string
    sessionsLabel: string
    did: string
    doIt: string
    rate: string
}

export const SPORT_COPY: Record<EnduranceSport, SportCopy> = {
    run: {
        session: 'run',
        sessions: 'runs',
        sessionsLabel: 'Runs',
        did: 'Ran',
        doIt: 'Run',
        rate: 'pace',
    },
    ride: {
        session: 'ride',
        sessions: 'rides',
        sessionsLabel: 'Rides',
        did: 'Rode',
        doIt: 'Ride',
        rate: 'speed',
    },
}
