import type { WeeklyGoals } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import { formatSpeed } from '@roxcoach/bff/core/utils/formatters.utils'
import type { RideBucketDTO } from '@roxcoach/bff/modules/training/types/progress'

export const rideGoalKm = (goals: WeeklyGoals | undefined) =>
    goals === undefined || goals.weeklyRideDistanceM === null
        ? null
        : goals.weeklyRideDistanceM / 1000

// Km compared at the one decimal shown, so a week that reads as the goal counts as reached.
export const roundToShownKm = (km: number) => Math.round(km * 10) / 10

export const averageSpeed = ({ distanceM, movingTimeS }: RideBucketDTO) =>
    movingTimeS > 0 && distanceM > 0 ? formatSpeed(distanceM / movingTimeS) : null
