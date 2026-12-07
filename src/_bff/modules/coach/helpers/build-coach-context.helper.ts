import { HYROX_DIVISIONS } from '@/_bff/core/constants/hyrox.constants'
import { activityDurationS } from '@/_bff/core/utils/activity-time.utils'
import {
    formatClock,
    formatDuration,
    formatKm,
    formatKmNumber,
    formatPace,
    formatSpeed,
} from '@/_bff/core/utils/formatters.utils'
import {
    computeWeeklyGoalProgress,
    describeRunTypeRules,
    type WeeklyGoalProgress,
} from '@/_bff/core/utils/weekly-goals.utils'
import { computeTotals } from '@/_bff/core/utils/week-stats.utils'
import {
    addDays,
    DAY_MS,
    isoWeekday,
    parseIsoDate,
    startOfWeek,
} from '@/_bff/core/utils/week-dates.utils'
import { CONTEXT_MAX_CHARS } from '@/_bff/modules/coach/constants'
import {
    HYROX_TAPER_DAYS,
    HYROX_TAPER_MISTAKES,
    HYROX_TAPER_PHASES,
    HYROX_TAPER_RULE,
} from '@/_bff/modules/coach/knowledge/hyrox-taper.knowledge'
import {
    IRONMAN_WEEK,
    IRONMAN_WEEK_RULE,
} from '@/_bff/modules/coach/knowledge/ironman-week.knowledge'
import type { CoachContext, CoachContextInput } from '@/_bff/modules/coach/types'
import type { ActivityDTO } from '@/_bff/modules/training/types'

// `rules` go to the system prompt, and only when the section is in the context.
type Section = { title: string; lines: string[]; rules?: string[] }
type GoalProgress = WeeklyGoalProgress['longRuns']

const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const WEEKS_SHOWN = 4
const RECENT_SHOWN = 10
const RUN_TYPE_LABELS: Record<NonNullable<ActivityDTO['runType']>, string> = {
    long: 'long run',
    fast: 'fast run',
    chill: 'Z2 run',
}
const NO_ACTIVITIES = 'No activities in the last 35 days.'

const divisionLabel = (key: string) =>
    HYROX_DIVISIONS.find((item) => item.key === key)?.label ?? key

const weekdayName = (iso: string) => WEEKDAY_NAMES[isoWeekday(iso) - 1]

const renderSection = ({ title, lines }: Section) => [title, ...lines].join('\n')

const omittedNote = (count: number) =>
    count > 0 ? [`(${count} older entries omitted for length)`] : []

const todaySection = ({ today, timezone }: CoachContextInput): Section => ({
    title: 'Today',
    lines: [`${today} (${weekdayName(today)}), timezone ${timezone}`],
})

const athleteSection = ({ profile }: CoachContextInput): Section => {
    if (!profile) return { title: 'Athlete', lines: ['No profile saved yet.'] }

    const lines: string[] = []
    if (profile.maxHr != null) lines.push(`Max heart rate: ${profile.maxHr} bpm`)
    if (profile.restingHr != null) lines.push(`Resting heart rate: ${profile.restingHr} bpm`)
    if (profile.hyroxDivision) lines.push(`Hyrox division: ${divisionLabel(profile.hyroxDivision)}`)
    if (profile.weeklyHoursCap != null) lines.push(`Weekly hours cap: ${profile.weeklyHoursCap} h`)
    if (profile.notes) lines.push(`Notes: ${profile.notes}`)

    return { title: 'Athlete', lines: lines.length > 0 ? lines : ['No details saved yet.'] }
}

// Locale-independent ordering (plain code unit comparison).
const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

const daysBetween = (from: string, to: string) =>
    Math.round((parseIsoDate(to).getTime() - parseIsoDate(from).getTime()) / DAY_MS)

const goalsSection = ({ races, today }: CoachContextInput): Section => {
    const upcoming = races
        .filter((race) => race.status === 'upcoming')
        .toSorted((a, b) => compareText(a.raceDate, b.raceDate) || compareText(a.name, b.name))

    if (upcoming.length === 0) return { title: 'Goals', lines: ['No upcoming races.'] }

    const lines = upcoming.map((race) => {
        const days = daysBetween(today, race.raceDate)
        const parts = [
            `${race.raceDate} ${race.name} (${race.raceType}, priority ${race.priority})`,
            days < 0 ? '(date passed)' : `${days} days to go`,
            `target ${formatClock(race.targetTimeS)}`,
        ]
        if (race.hyroxDivision) parts.push(divisionLabel(race.hyroxDivision))
        else if (race.distanceM != null) parts.push(formatKm(race.distanceM) ?? '')
        if (race.location) parts.push(`location ${race.location}`)
        if (race.notes) parts.push(`notes: ${race.notes}`)

        return `- ${parts.join(', ')}`
    })

    return { title: 'Goals', lines }
}

const TAPERED_PRIORITIES = new Set(['A', 'B'])

// Only for the nearest upcoming Hyrox race that is tapered for (priority A or B, C is raced as
// part of the load) and at most HYROX_TAPER_DAYS away; race day itself is not a taper phase.
const taperSections = ({ races, today }: CoachContextInput): Section[] => {
    const race = races
        .filter(
            (item) =>
                item.status === 'upcoming' &&
                item.raceType === 'hyrox' &&
                TAPERED_PRIORITIES.has(item.priority)
        )
        .map((item) => ({ item, days: daysBetween(today, item.raceDate) }))
        .filter(({ days }) => days >= 1 && days <= HYROX_TAPER_DAYS)
        .toSorted((a, b) => a.days - b.days || compareText(a.item.name, b.item.name))[0]

    if (!race) return []

    const current = HYROX_TAPER_PHASES.find(
        (phase) => race.days >= phase.fromDays && race.days <= phase.toDays
    )
    const phaseLines = HYROX_TAPER_PHASES.map((phase) => {
        const marker = phase === current ? ' (current phase)' : ''
        return `- ${phase.label}${marker}, ${phase.volume}: ${phase.whatToDo}`
    })

    return [
        {
            title: 'Hyrox taper',
            lines: [
                `The athlete is tapering for ${race.item.name} on ${race.item.raceDate}, ${race.days} days to go. Current phase: ${current?.label ?? '-'}.`,
                'Taper plan (volume relative to the usual weeks, intensity stays at race pace):',
                ...phaseLines,
                'Common taper mistakes to steer the athlete away from:',
                ...HYROX_TAPER_MISTAKES.map((mistake) => `- ${mistake}`),
            ],
            rules: [HYROX_TAPER_RULE],
        },
    ]
}

// Only for an athlete on the Ironman dashboard mode or with an upcoming Ironman race not yet passed.
const ironmanWeekSections = ({ profile, races, today }: CoachContextInput): Section[] => {
    const hasIronmanRace = races.some(
        (race) =>
            race.status === 'upcoming' &&
            race.raceType === 'ironman' &&
            daysBetween(today, race.raceDate) >= 0
    )
    if (profile?.dashboardMode !== 'ironman' && !hasIronmanRace) return []

    return [
        {
            title: 'Ironman week',
            lines: [
                'Weekly structure of the Ironman training (the base week, adapted to the data):',
                ...IRONMAN_WEEK.map(({ day, sessions }) => `- ${day}: ${sessions}`),
            ],
            rules: [IRONMAN_WEEK_RULE],
        },
    ]
}

const toStatsItems = (activities: ActivityDTO[]) =>
    activities.map((activity) => ({
        type: 'activity' as const,
        date: activity.localDate,
        activity,
    }))

const distanceLine = (label: string, progress: GoalProgress) => {
    if (!progress) return []
    const toGo = progress.remaining > 0 ? `, ${formatKmNumber(progress.remaining)} km to go` : ''
    return [
        `${label}: ${formatKmNumber(progress.done)} of ${formatKmNumber(progress.goal)} km done${toGo}`,
    ]
}

const countLine = (label: string, progress: GoalProgress) =>
    progress ? [`${label}: ${progress.done} of ${progress.goal} done`] : []

const weeklyGoalsSection = ({ goals, activities, today }: CoachContextInput): Section => {
    const progress = computeWeeklyGoalProgress({ goals, items: toStatsItems(activities), today })
    const lines = [
        ...distanceLine('Running distance', progress.distanceM),
        ...distanceLine('Riding distance', progress.rideDistanceM),
        ...countLine('Long runs', progress.longRuns),
        ...countLine('Fast runs', progress.fastRuns),
        ...countLine('Z2 runs', progress.chillRuns),
        ...countLine('Strength sessions', progress.strengthSessions),
    ]

    const rule = describeRunTypeRules(goals.runTypeRules)
    if (lines.length === 0) return { title: 'Weekly goals', lines: ['No weekly goals set.', rule] }

    return {
        title: 'Weekly goals',
        lines: [...lines, `Days left this week, today included: ${progress.daysLeft}`, rule],
    }
}

const weeksSection = (input: CoachContextInput, shown: number): Section => {
    if (input.activities.length === 0) return { title: 'Last 4 weeks', lines: [NO_ACTIVITIES] }

    const items = toStatsItems(input.activities)
    const currentWeek = startOfWeek(input.today)
    const lines: string[] = []

    for (let index = 0; index < shown; index++) {
        const weekStart = addDays(currentWeek, -7 * index)
        const totals = computeTotals(items, weekStart, addDays(weekStart, 6))
        lines.push(
            `Week of ${weekStart}: ${formatDuration(totals.doneMinutes * 60)}, ${totals.doneSessions} sessions, ${totals.runKm.toFixed(1)} km run`
        )
    }

    return { title: 'Last 4 weeks', lines: [...lines, ...omittedNote(WEEKS_SHOWN - shown)] }
}

// A run reads as a pace, a ride as a speed; the other categories show no speed.
const SPEED_FORMATS = new Map([
    ['run', formatPace],
    ['ride', formatSpeed],
])

const activityLine = (activity: ActivityDTO) => {
    const parts = [activity.localDate, activity.name, activity.category]
    const distance = formatKm(activity.distanceM)
    const pace = SPEED_FORMATS.get(activity.category)?.(activity.avgSpeedMps) ?? null
    if (distance && pace) parts.push(`${distance} at ${pace}`)
    else if (distance) parts.push(distance)
    const duration = formatDuration(activityDurationS(activity))
    if (duration) parts.push(duration)
    if (activity.avgHr != null) parts.push(`avg HR ${activity.avgHr}`)
    if (activity.perceivedEffort != null) parts.push(`effort ${activity.perceivedEffort}`)
    if (activity.category === 'run' && activity.runType)
        parts.push(RUN_TYPE_LABELS[activity.runType])

    return `- ${parts.join(' | ')}`
}

const recentSection = ({ activities }: CoachContextInput, shown: number): Section => {
    if (activities.length === 0) return { title: 'Recent', lines: [NO_ACTIVITIES] }

    const newest = activities
        .toSorted(
            (a, b) =>
                b.localDate.localeCompare(a.localDate) || b.startedAt.localeCompare(a.startedAt)
        )
        .slice(0, RECENT_SHOWN)

    return {
        title: 'Recent',
        lines: [
            ...newest.slice(0, shown).map((item) => activityLine(item)),
            ...omittedNote(newest.length - shown),
        ],
    }
}

/**
 * Builds the data block sent with every coach request. Pure: the weekday comes from the date string.
 * Over `maxChars`, Recent shrinks first, then Last 4 weeks; the other sections are never cut.
 * The rules come from the sections that are present, so they never depend on the trimming.
 */
export const buildCoachContext = (
    input: CoachContextInput,
    maxChars: number = CONTEXT_MAX_CHARS
): CoachContext => {
    const fixed = [
        todaySection(input),
        athleteSection(input),
        goalsSection(input),
        ...taperSections(input),
        ...ironmanWeekSections(input),
        weeklyGoalsSection(input),
    ]
    const render = (weeks: number, recent: number) =>
        [...fixed, weeksSection(input, weeks), recentSection(input, recent)]
            .map((section) => renderSection(section))
            .join('\n\n')

    let weeks = WEEKS_SHOWN
    let recent = RECENT_SHOWN
    let text = render(weeks, recent)

    while (text.length > maxChars && (recent > 0 || weeks > 0)) {
        if (recent > 0) recent--
        else weeks--
        text = render(weeks, recent)
    }

    return { text, rules: fixed.flatMap((section) => section.rules ?? []) }
}
