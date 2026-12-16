import {
    MIN_PACE_S_PER_KM,
    type EnduranceSport,
} from '@roxcoach/bff/core/constants/progress.constants'
import {
    RACE_DISTANCES,
    RACE_DISTANCE_CATALOG_VERSION,
    type RaceDistanceId,
} from '@roxcoach/bff/core/constants/race-distances.constants'
import {
    RIDE_DISTANCES,
    RIDE_DISTANCE_CATALOG_VERSION,
    type RideDistanceId,
} from '@roxcoach/bff/core/constants/ride-distances.constants'

export type BestEffortDistanceId = RaceDistanceId | RideDistanceId

export type BestEffortDistance = { id: BestEffortDistanceId; label: string; distanceM: number }

type BestEffortCatalog = {
    version: number
    distances: readonly BestEffortDistance[]
    // A step between two points above this is a GPS error, so no effort crosses it.
    maxSpeedMps: number
    // A whole effort faster than this is an error too.
    minPaceSPerKm: number
}

export const BEST_EFFORTS: Record<EnduranceSport, BestEffortCatalog> = {
    run: {
        version: RACE_DISTANCE_CATALOG_VERSION,
        distances: RACE_DISTANCES,
        maxSpeedMps: 10,
        minPaceSPerKm: MIN_PACE_S_PER_KM,
    },
    ride: {
        version: RIDE_DISTANCE_CATALOG_VERSION,
        distances: RIDE_DISTANCES,
        maxSpeedMps: 25,
        minPaceSPerKm: 60,
    },
}

export const BEST_EFFORT_DISTANCE_IDS = [...RACE_DISTANCES, ...RIDE_DISTANCES].map(({ id }) => id)
