import { makeActivity } from '@/modules/calendar/__fixtures__/fixtures'

export const FIRST_RUN = makeActivity({
    id: '7a1f0f4e-3b0e-4c53-9a0a-6a3a3d2f9c11',
    name: 'Easy run Monsanto',
    source: 'zepp',
    localDate: '2026-12-13',
    distanceM: 8200,
    movingTimeS: 2657,
    elapsedTimeS: 2762,
    avgSpeedMps: 8200 / 2657,
    avgHr: 148,
    elevationGainM: null,
    runType: 'chill',
})

export const SECOND_RUN = makeActivity({
    id: '1c9b8a52-6f0d-4c1e-8a57-2f4d1b7e6a90',
    name: 'Evening run',
    localDate: '2026-11-12',
    distanceM: 7000,
    movingTimeS: 2352,
    elapsedTimeS: 2430,
    avgSpeedMps: null,
    avgHr: 156,
    elevationGainM: 64,
    runType: 'chill',
})
