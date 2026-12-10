type ActivityDuration = { movingTimeS: number | null; elapsedTimeS: number | null }

export const activityDurationS = (activity: ActivityDuration) =>
    activity.movingTimeS ?? activity.elapsedTimeS
