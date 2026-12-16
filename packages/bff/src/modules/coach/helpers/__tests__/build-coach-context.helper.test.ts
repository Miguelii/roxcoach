// @vitest-environment node
/* oxlint-disable max-lines, max-lines-per-function -- one suite per module, one case per behavior */
import { describe, expect, it } from 'vitest'
import {
    DEFAULT_RUN_TYPE_RULES,
    DEFAULT_WEEKLY_GOALS,
} from '@roxcoach/bff/core/constants/weekly-goals.constants'
import { describeRunTypeRules } from '@roxcoach/bff/core/utils/weekly-goals.utils'
import { HYROX_TAPER_RULE } from '@roxcoach/bff/modules/coach/knowledge/hyrox-taper.knowledge'
import { IRONMAN_WEEK_RULE } from '@roxcoach/bff/modules/coach/knowledge/ironman-week.knowledge'
import { buildCoachContext as buildContext } from '@roxcoach/bff/modules/coach/helpers/build-coach-context.helper'
import type { CoachContextInput } from '@roxcoach/bff/modules/coach/types'
import type { ProfileDTO } from '@roxcoach/bff/modules/athlete/types'
import type { RaceDTO } from '@roxcoach/bff/modules/races/types'
import type { ActivityDTO } from '@roxcoach/bff/modules/training/types'

const contextText = (...args: Parameters<typeof buildContext>) => buildContext(...args).text

const PROFILE: ProfileDTO = {
    displayName: 'Zephyrina Quuxbert',
    timezone: 'Europe/Lisbon',
    maxHr: 188,
    restingHr: 48,
    hyroxDivision: 'open_men',
    notes: 'Left knee sensitive',
    dashboardMode: 'triathlon',
}

const race = (overrides: Partial<RaceDTO>): RaceDTO => ({
    id: 'race',
    name: 'Race',
    raceType: 'running',
    raceDate: '2026-12-06',
    location: null,
    distanceM: null,
    hyroxDivision: null,
    targetTimeS: 3600,
    priority: 'B',
    status: 'upcoming',
    resultTimeS: null,
    notes: null,
    ...overrides,
})

const RACES: RaceDTO[] = [
    race({
        id: 'r1',
        name: 'Hyrox Lisbon',
        raceType: 'hyrox',
        raceDate: '2027-01-16',
        location: 'Lisbon',
        hyroxDivision: 'open_men',
        targetTimeS: 4200,
        priority: 'A',
        notes: 'Main goal',
    }),
    race({ id: 'r2', name: 'Porto 10k', distanceM: 10000, targetTimeS: 2399 }),
]

const activity = (overrides: Partial<ActivityDTO>): ActivityDTO => ({
    id: 'a',
    source: 'manual',
    category: 'run',
    name: 'Run',
    startedAt: '2026-11-19T07:00:00Z',
    localDate: '2026-11-19',
    distanceM: null,
    movingTimeS: null,
    elapsedTimeS: null,
    elevationGainM: null,
    avgHr: null,
    maxHr: null,
    avgSpeedMps: null,
    calories: null,
    bodyWeightKg: null,
    lyftaTotalVolumeKgReps: null,
    perceivedEffort: null,
    notes: null,
    runType: null,
    runTypeManual: false,
    ...overrides,
})

const ACTIVITIES: ActivityDTO[] = [
    activity({
        id: 'a1',
        name: 'Tempo run',
        distanceM: 10000,
        movingTimeS: 3000,
        avgSpeedMps: 10000 / 3000,
        avgHr: 160,
        perceivedEffort: 7,
    }),
    activity({
        id: 'a2',
        name: 'Hyrox simulation',
        category: 'hyrox',
        startedAt: '2026-11-17T18:00:00Z',
        localDate: '2026-11-17',
        movingTimeS: 4500,
        avgHr: 150,
    }),
    activity({
        id: 'a3',
        name: 'Long run',
        startedAt: '2026-11-10T07:00:00Z',
        localDate: '2026-11-10',
        distanceM: 20000,
        movingTimeS: 6600,
        avgSpeedMps: 20000 / 6600,
    }),
    activity({
        id: 'a4',
        name: 'Easy run',
        startedAt: '2026-11-03T07:00:00Z',
        localDate: '2026-11-03',
        distanceM: 5000,
        movingTimeS: 1800,
        avgHr: 140,
    }),
    activity({
        id: 'a5',
        name: 'Gym',
        category: 'strength',
        startedAt: '2026-10-28T17:00:00Z',
        localDate: '2026-10-28',
        movingTimeS: 3600,
    }),
]

const FULL: CoachContextInput = {
    today: '2026-11-20',
    timezone: 'Europe/Lisbon',
    profile: PROFILE,
    goals: DEFAULT_WEEKLY_GOALS,
    races: RACES,
    activities: ACTIVITIES,
}

const hyrox = (raceDate: string, overrides: Partial<RaceDTO> = {}) =>
    race({
        id: 'h1',
        name: 'Hyrox Vigo',
        raceType: 'hyrox',
        raceDate,
        hyroxDivision: 'open_men',
        priority: 'A',
        ...overrides,
    })
const ironman = (raceDate: string, overrides: Partial<RaceDTO> = {}) =>
    race({ id: 'im', name: 'Ironman Cascais', raceType: 'ironman', raceDate, ...overrides })

const withRaces = (races: RaceDTO[]) => contextText({ ...FULL, races })

const EMPTY: CoachContextInput = {
    today: '2026-11-20',
    timezone: 'Europe/Lisbon',
    profile: null,
    goals: DEFAULT_WEEKLY_GOALS,
    races: [],
    activities: [],
}

const TODAY_SECTION = 'Today\n2026-11-20 (Friday), timezone Europe/Lisbon'

const GOALS_SECTION = `Goals
- 2026-12-06 Porto 10k (running, priority B), 16 days to go, target 39:59, 10.0 km
- 2027-01-16 Hyrox Lisbon (hyrox, priority A), 57 days to go, target 1:10:00, Open Men, location Lisbon, notes: Main goal`

const RULE_LINE = describeRunTypeRules(DEFAULT_RUN_TYPE_RULES)

const WEEKLY_GOALS_SECTION = `Weekly goals
No weekly goals set.
${RULE_LINE}`

const GOALS_WEEK: CoachContextInput = {
    ...FULL,
    today: '2026-11-26',
    goals: {
        ...DEFAULT_WEEKLY_GOALS,
        weeklyRunDistanceM: 30000,
        longRunsPerWeek: 1,
        fastRunsPerWeek: 1,
    },
    activities: [
        activity({ id: 'w1', localDate: '2026-11-22', distanceM: 10000, runType: 'long' }),
        activity({ id: 'w2', localDate: '2026-11-23', distanceM: 5000, runType: 'fast' }),
        activity({ id: 'w3', localDate: '2026-11-25', distanceM: 8400, runType: 'long' }),
        activity({ id: 'w4', localDate: '2026-11-24', category: 'hyrox', distanceM: 8000 }),
    ],
}

describe('buildCoachContext', () => {
    it('adds a chill runs line when the chill runs goal is set', () => {
        const text = contextText({
            ...GOALS_WEEK,
            goals: { ...GOALS_WEEK.goals, chillRunsPerWeek: 2 },
            activities: [
                ...GOALS_WEEK.activities,
                activity({ id: 'w6', localDate: '2026-11-26', distanceM: 4000, runType: 'chill' }),
            ],
        })

        expect(text).toContain('Fast runs: 1 of 1 done\nChill runs: 1 of 2 done\n')
        expect(text).toContain('- 2026-11-26 | Run | run | 4.0 km | chill run')
        expect(text).not.toContain('Z2')
    })

    it('adds a riding distance line when the bike goal is set', () => {
        const text = contextText({
            ...GOALS_WEEK,
            goals: { ...GOALS_WEEK.goals, weeklyRideDistanceM: 120000 },
            activities: [
                ...GOALS_WEEK.activities,
                activity({ id: 'w5', localDate: '2026-11-24', category: 'ride', distanceM: 42000 }),
            ],
        })

        expect(text).toContain(
            'Running distance: 13.4 of 30 km done, 16.6 km to go\nRiding distance: 42 of 120 km done, 78 km to go'
        )
    })

    it('has no riding distance line without a bike goal', () => {
        expect(contextText(GOALS_WEEK)).not.toContain('Riding distance')
    })

    it('builds the full block for a complete athlete', () => {
        const expected = `${TODAY_SECTION}

Athlete
Max heart rate: 188 bpm
Resting heart rate: 48 bpm
Hyrox division: Open Men
Notes: Left knee sensitive

${GOALS_SECTION}

${WEEKLY_GOALS_SECTION}

Last 4 weeks
Week of 2026-11-16: 2h 05m, 2 sessions, 10.0 km run
Week of 2026-11-09: 1h 50m, 1 sessions, 20.0 km run
Week of 2026-11-02: 30m, 1 sessions, 5.0 km run
Week of 2026-10-26: 1h 00m, 1 sessions, 0.0 km run

Recent
- 2026-11-19 | Tempo run | run | 10.0 km at 5:00 /km | 50m | avg HR 160 | effort 7
- 2026-11-17 | Hyrox simulation | hyrox | 1h 15m | avg HR 150
- 2026-11-10 | Long run | run | 20.0 km at 5:30 /km | 1h 50m
- 2026-11-03 | Easy run | run | 5.0 km | 30m | avg HR 140
- 2026-10-28 | Gym | strength | 1h 00m`

        expect(contextText(FULL)).toBe(expected)
    })

    it('describes a ride with its speed instead of a pace', () => {
        const ride = activity({
            id: 'r1',
            category: 'ride',
            name: 'Morning ride',
            distanceM: 24900,
            movingTimeS: 4500,
            avgSpeedMps: 5.53,
        })

        expect(contextText({ ...FULL, activities: [ride] })).toContain(
            '- 2026-11-19 | Morning ride | ride | 24.9 km at 19.9 km/h | 1h 15m'
        )
    })

    it('states plainly that there are no races', () => {
        expect(contextText({ ...FULL, races: [] })).toContain(
            'Goals\nNo upcoming races.\n\nWeekly goals'
        )
    })

    it('states plainly that there is no profile', () => {
        expect(contextText({ ...FULL, profile: null })).toContain(
            'Athlete\nNo profile saved yet.\n\nGoals'
        )
    })

    it('states plainly that there are no activities', () => {
        const text = contextText({ ...FULL, activities: [] })

        expect(text).toContain('Last 4 weeks\nNo activities in the last 35 days.\n\nRecent')
        expect(text).toMatch(/Recent\nNo activities in the last 35 days\.$/u)
    })

    it('renders the Weekly goals section with progress, days left and the rule', () => {
        expect(contextText(GOALS_WEEK)).toContain(`Weekly goals
Running distance: 13.4 of 30 km done, 16.6 km to go
Long runs: 1 of 1 done
Fast runs: 1 of 1 done
Days left this week, today included: 4
${RULE_LINE}

Last 4 weeks`)
    })

    it('says No weekly goals set. when no goal is set (rule line still present)', () => {
        expect(contextText(FULL)).toContain(`${WEEKLY_GOALS_SECTION}\n\nLast 4 weeks`)
    })

    it('has no Availability section', () => {
        expect(contextText(FULL)).not.toContain('Availability')
        expect(contextText(EMPTY)).not.toContain('Availability')
    })

    it('adds the run type to run lines', () => {
        const text = contextText(GOALS_WEEK)

        expect(text).toContain('- 2026-11-25 | Run | run | 8.4 km | long run')
        expect(text).toContain('- 2026-11-23 | Run | run | 5.0 km | fast run')
        expect(text).toMatch(/^- 2026-11-24 \| Run \| hyrox \| 8\.0 km$/mu)
    })

    it('never cuts the Weekly goals section for length', () => {
        expect(contextText(GOALS_WEEK, 1)).toContain(
            'Running distance: 13.4 of 30 km done, 16.6 km to go'
        )
    })

    it('returns the exact empty block when nothing is known', () => {
        expect(contextText(EMPTY)).toBe(`${TODAY_SECTION}

Athlete
No profile saved yet.

Goals
No upcoming races.

${WEEKLY_GOALS_SECTION}

Last 4 weeks
No activities in the last 35 days.

Recent
No activities in the last 35 days.`)
    })

    it('leaves completed and cancelled races out of Goals', () => {
        const races = [
            ...RACES,
            race({ id: 'r3', name: 'Done 5k', status: 'completed', raceDate: '2026-10-01' }),
            race({
                id: 'r4',
                name: 'Cancelled Marathon',
                status: 'cancelled',
                raceDate: '2027-04-01',
            }),
        ]
        const text = contextText({ ...FULL, races })

        expect(text).toContain(GOALS_SECTION)
        expect(text).not.toContain('Done 5k')
        expect(text).not.toContain('Cancelled Marathon')
    })

    it('shrinks Recent then Last 4 weeks and never cuts the other sections', () => {
        const full = contextText(FULL)
        const cap = full.length - 2
        const mid = contextText(FULL, cap)

        expect(mid.length).toBeLessThanOrEqual(cap)
        expect(mid.match(/^- \S+ \| /gmu)).toHaveLength(4)

        expect(mid).toContain('Tempo run')
        expect(mid).not.toContain('Gym')
        expect(mid).toContain('older entries omitted for length')
        expect(mid).toContain('Week of 2026-10-26')

        const tiny = contextText(FULL, 1)

        expect(tiny).toContain(GOALS_SECTION)
        expect(tiny).toContain(WEEKLY_GOALS_SECTION)
        expect(tiny).toContain(TODAY_SECTION)
        expect(tiny).toContain('Notes: Left knee sensitive')
        expect(tiny).toContain(`Last 4 weeks
(4 older entries omitted for length)

Recent
(5 older entries omitted for length)`)
    })

    it('starts the week on Monday when today is a Monday', () => {
        const text = contextText({
            ...FULL,
            today: '2026-11-16',
            activities: [
                activity({ id: 'm1', localDate: '2026-11-16', movingTimeS: 600 }),
                activity({ id: 'm2', localDate: '2026-11-15', movingTimeS: 1200 }),
            ],
        })

        expect(text).toContain('2026-11-16 (Monday), timezone Europe/Lisbon')
        expect(text).toContain(
            'Week of 2026-11-16: 10m, 1 sessions, 0.0 km run\nWeek of 2026-11-09: 20m, 1 sessions'
        )
    })

    it('keeps a Sunday in the week that started on Monday', () => {
        const text = contextText({
            ...FULL,
            today: '2026-11-22',
            activities: [
                activity({ id: 's1', localDate: '2026-11-22', movingTimeS: 600 }),
                activity({ id: 's2', localDate: '2026-11-16', movingTimeS: 1200 }),
            ],
        })

        expect(text).toContain('2026-11-22 (Sunday), timezone Europe/Lisbon')
        expect(text).toContain(
            'Week of 2026-11-16: 30m, 2 sessions, 0.0 km run\nWeek of 2026-11-09: 0s, 0 sessions'
        )
    })

    it('shows the 10 newest of 12 unsorted activities, tie-broken by startedAt', () => {
        const days = [5, 12, 1, 9, 3, 11, 7, 2, 10, 4, 8, 6]
        const activities = days.map((day) =>
            activity({
                id: `d${day}`,
                name: `Day ${day}`,
                startedAt: `2026-11-${String(day).padStart(2, '0')}T07:00:00Z`,
                localDate: `2026-11-${String(day).padStart(2, '0')}`,
            })
        )
        activities.push(
            activity({
                id: 'late',
                name: 'Evening',
                startedAt: '2026-11-12T19:00:00Z',
                localDate: '2026-11-12',
            })
        )
        const recent = contextText({ ...FULL, activities }).split('\n\nRecent\n')[1]
        const names = recent.split('\n').map((line) => line.split(' | ')[1])

        expect(names).toEqual([
            'Evening',
            'Day 12',
            'Day 11',
            'Day 10',
            'Day 9',
            'Day 8',
            'Day 7',
            'Day 6',
            'Day 5',
            'Day 4',
        ])
    })

    it('orders goals on the same date by name', () => {
        const races = [
            race({ id: 'z', name: 'Zeta 5k', raceDate: '2026-12-06' }),
            race({ id: 'a', name: 'Alpha 5k', raceDate: '2026-12-06' }),
        ]
        const text = contextText({ ...FULL, races })

        expect(text.indexOf('Alpha 5k')).toBeLessThan(text.indexOf('Zeta 5k'))
    })

    it('counts days to go across a month end and a leap day', () => {
        const text = contextText({
            ...FULL,
            today: '2028-02-27',
            races: [
                race({ raceDate: '2028-02-29' }),
                race({ id: 'r9', name: 'March', raceDate: '2028-03-01' }),
            ],
        })

        expect(text).toContain('2028-02-29 Race (running, priority B), 2 days to go')
        expect(text).toContain('2028-03-01 March (running, priority B), 3 days to go')
    })

    it('marks an upcoming race with a past date instead of a negative count', () => {
        const text = contextText({
            ...FULL,
            races: [race({ raceDate: '2026-11-10' })],
        })

        expect(text).toContain('2026-11-10 Race (running, priority B), (date passed), target')
        expect(text).not.toContain('-10 days')
    })

    describe('Hyrox taper', () => {
        it('leaves the section out when the Hyrox race is more than 14 days away', () => {
            expect(withRaces([hyrox('2026-12-05')])).not.toContain('Hyrox taper')
        })

        it.each([
            ['2026-12-04', 14, 'Week -2'],
            ['2026-11-28', 8, 'Week -2'],
            ['2026-11-27', 7, 'Race week'],
            ['2026-11-23', 3, 'Race week'],
            ['2026-11-22', 2, 'Two days out'],
            ['2026-11-21', 1, 'Day before (very important)'],
        ])('on %s (%i days to go) the phase is %s', (raceDate, days, phase) => {
            const text = withRaces([hyrox(raceDate)])

            expect(text).toContain(
                `The athlete is tapering for Hyrox Vigo on ${raceDate}, ${days} days to go. Current phase: ${phase}.`
            )
            expect(text).toContain(`- ${phase} (current phase),`)
            expect(text.match(/\(current phase\)/gu)).toHaveLength(1)
        })

        it('lists the whole plan and the common mistakes', () => {
            const text = withRaces([hyrox('2026-12-01')])

            expect(text).toContain('- Week -2 (current phase), about 70% of the usual volume:')
            expect(text).toContain(
                '- Race week, 40 to 50% of the usual volume: Short race-pace blocks'
            )
            expect(text).toContain('- Two days out, very low volume or rest:')
            expect(text).toContain('Activation run: 15 to 20 easy minutes and a few strides')
            expect(text).toContain('Common taper mistakes to steer the athlete away from:')
            expect(text).toContain('- Trying new gear, food or strategy on race day.')
        })

        it('is left out on race day, for a C race and for a running race', () => {
            expect(withRaces([hyrox('2026-11-20')])).not.toContain('Hyrox taper')
            expect(withRaces([hyrox('2026-11-25', { priority: 'C' })])).not.toContain('Hyrox taper')
            expect(withRaces([race({ raceDate: '2026-11-25', priority: 'A' })])).not.toContain(
                'Hyrox taper'
            )
        })

        it('tapers for a B race and picks the nearest tapered Hyrox race', () => {
            const text = withRaces([
                hyrox('2026-12-02'),
                hyrox('2026-11-26', { id: 'h2', name: 'Hyrox Porto', priority: 'B' }),
            ])

            expect(text).toContain('tapering for Hyrox Porto on 2026-11-26, 6 days to go')
        })

        it('brings the taper rule only while the section is present', () => {
            expect(buildContext({ ...FULL, races: [hyrox('2026-11-25')] }).rules).toEqual([
                HYROX_TAPER_RULE,
            ])
            expect(buildContext({ ...FULL, races: [hyrox('2026-12-25')] }).rules).toEqual([])
        })

        it('is never cut when the context is over the size cap', () => {
            const text = contextText({ ...FULL, races: [hyrox('2026-11-25')] }, 100)

            expect(text).toContain('Common taper mistakes')
        })
    })

    describe('Ironman week', () => {
        it('lists the weekly structure for an upcoming Ironman race', () => {
            const text = withRaces([ironman('2027-10-16')])

            expect(text).toContain('Ironman week')
            expect(text).toContain('- Monday: Easy swim + gym, lower body')
            expect(text).toContain('- Saturday: Long ride + run off the bike')
            expect(text).toContain('- Sunday: Long run + upper body')
        })

        it('is present for an Ironman race dated today', () => {
            expect(withRaces([ironman('2026-11-20')])).toContain('Ironman week')
        })

        it('is left out on the triathlon mode without an Ironman race', () => {
            const text = contextText({
                ...FULL,
                profile: { ...PROFILE, dashboardMode: 'triathlon' },
                races: [],
            })

            expect(text).not.toContain('Ironman week')
        })

        it('is left out without an upcoming Ironman race', () => {
            expect(withRaces([])).not.toContain('Ironman week')
            expect(withRaces([ironman('2026-11-10')])).not.toContain('Ironman week')
            expect(withRaces([ironman('2026-11-19')])).not.toContain('Ironman week')
            expect(withRaces([ironman('2027-10-16', { status: 'completed' })])).not.toContain(
                'Ironman week'
            )
        })

        it('brings the Ironman rule only while the section is present', () => {
            expect(buildContext({ ...FULL, races: [ironman('2027-10-16')] }).rules).toEqual([
                IRONMAN_WEEK_RULE,
            ])
            expect(buildContext({ ...FULL, races: [] }).rules).toEqual([])
        })
    })

    it('never contains the display name or an em-dash', () => {
        const text = contextText(FULL)

        expect(text).not.toContain('Zephyrina')
        expect(text).not.toContain('Quuxbert')
        expect(text).not.toContain(String.fromCodePoint(0x2014))
    })
})
