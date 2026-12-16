export const RACE_DISTANCE_CATALOG_VERSION = 1

export const RACE_DISTANCES = [
    { id: '5k', label: '5K', distanceM: 5000 },
    { id: '10k', label: '10K', distanceM: 10000 },
    { id: 'half', label: 'Half marathon', distanceM: 21097.5 },
    { id: 'marathon', label: 'Marathon', distanceM: 42195 },
] as const

export type RaceDistance = (typeof RACE_DISTANCES)[number]
export type RaceDistanceId = RaceDistance['id']

const RACE_DISTANCE_TOLERANCE = 0.01

export const matchRaceDistance = (distanceM: number): RaceDistance | null =>
    RACE_DISTANCES.find(
        (distance) =>
            Math.abs(distanceM - distance.distanceM) <= distance.distanceM * RACE_DISTANCE_TOLERANCE
    ) ?? null
