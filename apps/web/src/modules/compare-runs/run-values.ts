import type { ActivityDTO } from '@roxcoach/bff/modules/training/types'
import { activityDurationS, speedOf } from '@roxcoach/bff/core/utils/activity-time.utils'

export const positiveOrNull = (value: number | null) => (value !== null && value > 0 ? value : null)

export const elevationGainOf = ({ elevationGainM }: ActivityDTO) =>
    elevationGainM !== null && elevationGainM >= 0 ? elevationGainM : null

export const paceSPerKmOf = (activity: ActivityDTO) => {
    const speedMps = speedOf(
        positiveOrNull(activity.avgSpeedMps),
        activity.distanceM,
        activityDurationS(activity)
    )
    return speedMps !== null && speedMps > 0 ? Math.round(1000 / speedMps) : null
}
