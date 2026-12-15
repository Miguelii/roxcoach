import {
    RACE_DISTANCES,
    matchRaceDistance,
    type RaceDistance,
} from '@roxcoach/bff/core/constants/race-distances.constants'
import type { RaceDTO } from '@roxcoach/bff/modules/races/types'
import type {
    BestEffortRun,
    PersonalBestDTO,
    PersonalBestGoalDTO,
    PersonalBestResultDTO,
    PersonalBestsDTO,
} from '@roxcoach/bff/modules/training/types/progress'

type Input = { runs: BestEffortRun[]; races: RaceDTO[]; today: string; from: string }

const SOURCE_RUN_TOLERANCE = 0.05

const isNearDistance = (distanceM: number | null, catalogM: number) =>
    distanceM !== null && Math.abs(distanceM - catalogM) <= catalogM * SOURCE_RUN_TOLERANCE

const compareResults = (a: PersonalBestResultDTO, b: PersonalBestResultDTO) =>
    a.date.localeCompare(b.date) || a.timeS - b.timeS

const compareByTime = (a: PersonalBestResultDTO, b: PersonalBestResultDTO) =>
    a.timeS - b.timeS || a.date.localeCompare(b.date)

const raceResultsAt = (races: RaceDTO[], distance: RaceDistance, today: string) =>
    races.filter(
        (race) =>
            race.status === 'completed' &&
            race.raceType === 'running' &&
            race.resultTimeS !== null &&
            race.raceDate <= today &&
            race.distanceM !== null &&
            matchRaceDistance(race.distanceM)?.id === distance.id
    )

const sourceRunOf = (race: RaceDTO, runs: BestEffortRun[], distance: RaceDistance) => {
    const candidates = runs.filter(
        (run) =>
            run.localDate === race.raceDate && isNearDistance(run.distanceM, distance.distanceM)
    )
    return candidates.length === 1 ? candidates[0] : null
}

const buildGoal = (
    races: RaceDTO[],
    distance: RaceDistance,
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

const buildDistance = (distance: RaceDistance, input: Input): PersonalBestDTO => {
    const raceResults: PersonalBestResultDTO[] = []
    const excludedActivityIds = new Set<string>()
    for (const race of raceResultsAt(input.races, distance, input.today)) {
        const source = sourceRunOf(race, input.runs, distance)
        if (source) excludedActivityIds.add(source.activityId)
        raceResults.push({
            timeS: race.resultTimeS ?? 0,
            date: race.raceDate,
            kind: 'race',
            activityId: source?.activityId ?? null,
        })
    }

    const segmentResults: PersonalBestResultDTO[] = []
    for (const run of input.runs) {
        const effort = run.bestEfforts.efforts[distance.id]
        if (!effort || excludedActivityIds.has(run.activityId)) continue
        segmentResults.push({
            timeS: effort.time_s,
            date: run.localDate,
            kind: 'segment',
            activityId: run.activityId,
        })
    }

    const results = [...raceResults, ...segmentResults].toSorted(compareResults)
    const best = results.toSorted(compareByTime)[0] ?? null
    const before = results.filter((result) => result.date < input.from)
    const previousBestS = before.length > 0 ? Math.min(...before.map((r) => r.timeS)) : null

    let record = previousBestS ?? Number.POSITIVE_INFINITY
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
        previousBestS,
        points,
    }
}

export function buildPersonalBests(input: Input): PersonalBestsDTO {
    return {
        from: input.from,
        to: input.today,
        distances: RACE_DISTANCES.map((distance) => buildDistance(distance, input)),
    }
}
