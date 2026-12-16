import {
    BEST_EFFORTS,
    type BestEffortDistance,
} from '@roxcoach/bff/core/constants/best-efforts.constants'
import type { EnduranceSport } from '@roxcoach/bff/core/constants/progress.constants'
import { matchRaceDistance } from '@roxcoach/bff/core/constants/race-distances.constants'
import type { RaceDTO } from '@roxcoach/bff/modules/races/types'
import type {
    BestEffortActivity,
    PersonalBestDTO,
    PersonalBestGoalDTO,
    PersonalBestResultDTO,
    PersonalBestsDTO,
} from '@roxcoach/bff/modules/training/types/progress'

type Input = {
    sport: EnduranceSport
    activities: BestEffortActivity[]
    races: RaceDTO[]
    today: string
    from: string
}

const SOURCE_ACTIVITY_TOLERANCE = 0.05

const isNearDistance = (distanceM: number | null, catalogM: number) =>
    distanceM !== null && Math.abs(distanceM - catalogM) <= catalogM * SOURCE_ACTIVITY_TOLERANCE

const compareResults = (a: PersonalBestResultDTO, b: PersonalBestResultDTO) =>
    a.date.localeCompare(b.date) || a.timeS - b.timeS

const compareByTime = (a: PersonalBestResultDTO, b: PersonalBestResultDTO) =>
    a.timeS - b.timeS || a.date.localeCompare(b.date)

const raceResultsAt = (races: RaceDTO[], distance: BestEffortDistance, today: string) =>
    races.filter(
        (race) =>
            race.status === 'completed' &&
            race.raceType === 'running' &&
            race.resultTimeS !== null &&
            race.raceDate <= today &&
            race.distanceM !== null &&
            matchRaceDistance(race.distanceM)?.id === distance.id
    )

const sourceActivityOf = (
    race: RaceDTO,
    activities: BestEffortActivity[],
    distance: BestEffortDistance
) => {
    const candidates = activities.filter(
        ({ localDate, distanceM }) =>
            localDate === race.raceDate && isNearDistance(distanceM, distance.distanceM)
    )
    return candidates.length === 1 ? candidates[0] : null
}

const buildGoal = (
    races: RaceDTO[],
    distance: BestEffortDistance,
    today: string,
    best: PersonalBestResultDTO | null
): PersonalBestGoalDTO | null => {
    const goal = races
        .filter(
            (race) =>
                race.status === 'upcoming' &&
                race.raceType === 'running' &&
                race.raceDate >= today &&
                race.distanceM !== null &&
                matchRaceDistance(race.distanceM)?.id === distance.id
        )
        .toSorted((a, b) => a.raceDate.localeCompare(b.raceDate))[0]
    if (!goal) return null
    return {
        raceId: goal.id,
        name: goal.name,
        raceDate: goal.raceDate,
        targetTimeS: goal.targetTimeS,
        gapS: best ? best.timeS - goal.targetTimeS : null,
    }
}

const buildDistance = (distance: BestEffortDistance, input: Input): PersonalBestDTO => {
    const raceResults: PersonalBestResultDTO[] = []
    const excludedActivityIds = new Set<string>()
    for (const race of raceResultsAt(input.races, distance, input.today)) {
        const source = sourceActivityOf(race, input.activities, distance)
        if (source) excludedActivityIds.add(source.activityId)
        raceResults.push({
            timeS: race.resultTimeS ?? 0,
            date: race.raceDate,
            kind: 'race',
            activityId: source?.activityId ?? null,
        })
    }

    const segmentResults: PersonalBestResultDTO[] = []
    for (const { activityId, localDate, bestEfforts } of input.activities) {
        const effort = bestEfforts.efforts[distance.id]
        if (!effort || excludedActivityIds.has(activityId)) continue
        segmentResults.push({
            timeS: effort.time_s,
            date: localDate,
            kind: 'segment',
            activityId,
        })
    }

    const results = [...raceResults, ...segmentResults].toSorted(compareResults)
    const best = results.toSorted(compareByTime)[0] ?? null
    const before = results.filter((result) => result.date < input.from)

    let record = Math.min(...before.map((result) => result.timeS))
    const points = results.flatMap((result) => {
        if (result.date < input.from) return []
        const isNewBest = result.timeS < record
        if (isNewBest) record = result.timeS
        return [{ ...result, isNewBest }]
    })

    return {
        distance: distance.id,
        best,
        goal: buildGoal(input.races, distance, input.today, best),
        points,
    }
}

export function buildPersonalBests(input: Input): PersonalBestsDTO {
    return {
        from: input.from,
        to: input.today,
        distances: BEST_EFFORTS[input.sport].distances.map((distance) =>
            buildDistance(distance, input)
        ),
    }
}
