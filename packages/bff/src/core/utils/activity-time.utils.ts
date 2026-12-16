type ActivityDuration = { movingTimeS: number | null; elapsedTimeS: number | null }

export const activityDurationS = (activity: ActivityDuration) =>
    activity.movingTimeS ?? activity.elapsedTimeS

export const speedOf = (speedMps: number | null, distanceM: number | null, timeS: number | null) =>
    speedMps ?? (distanceM && timeS ? distanceM / timeS : null)
