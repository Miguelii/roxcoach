import { activityDurationS } from '@/_bff/core/utils/activity-time.utils'

type WeekTotals = {
    doneMinutes: number
    doneSessions: number
    runKm: number
    rideKm: number
}

// Structural subset of the training `CalendarItem` (core cannot import module types).
type StatsActivity = Parameters<typeof activityDurationS>[0] & {
    category: string
    distanceM: number | null
}

type StatsItem = { type: string; date: string } & (
    | { type: 'activity'; activity: StatsActivity }
    | { type: string; activity?: undefined }
)

type ActivityItem = { type: 'activity'; date: string; activity: StatsActivity }

// Races are not training load: every stat here reads activities only.
const activitiesIn = (items: StatsItem[], from: string, to: string): ActivityItem[] =>
    items.filter(
        (item): item is ActivityItem =>
            item.type === 'activity' && item.date >= from && item.date <= to
    )

const minutesOf = (item: ActivityItem) => (activityDurationS(item.activity) ?? 0) / 60

/** Totals of the activities from `from` to `to` (inclusive). */
export const computeTotals = (items: StatsItem[], from: string, to: string): WeekTotals => {
    const totals: WeekTotals = { doneMinutes: 0, doneSessions: 0, runKm: 0, rideKm: 0 }

    for (const item of activitiesIn(items, from, to)) {
        totals.doneMinutes += minutesOf(item)
        totals.doneSessions += 1
        const km = (item.activity.distanceM ?? 0) / 1000
        if (item.activity.category === 'run') totals.runKm += km
        if (item.activity.category === 'ride') totals.rideKm += km
    }

    return totals
}
