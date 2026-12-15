import { MULTISPORT_RACE_TYPES } from '@roxcoach/bff/core/constants/race.constants'
import type { RaceDTO } from '@roxcoach/bff/modules/races/types'

const PRIORITY_ORDER = { A: 0, B: 1, C: 2 } as const

const firstByPriority = (candidates: RaceDTO[]) =>
    candidates.toSorted(
        (a, b) =>
            PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
            a.raceDate.localeCompare(b.raceDate) ||
            a.name.localeCompare(b.name)
    )[0] ?? null

// The upcoming race the readiness is about: a running race with a distance, or a Hyrox.
export function pickNextRace(races: RaceDTO[]): RaceDTO | null {
    return firstByPriority(
        races.filter(
            (race) =>
                race.status === 'upcoming' &&
                (race.raceType === 'hyrox' ||
                    (race.raceType === 'running' && race.distanceM !== null))
        )
    )
}

export function pickNextEvent(races: RaceDTO[]): RaceDTO | null {
    return firstByPriority(
        races.filter(
            (race) =>
                race.status === 'upcoming' &&
                (race.raceType === 'hyrox' ||
                    (race.raceType === 'running' && race.distanceM !== null) ||
                    MULTISPORT_RACE_TYPES.some((raceType) => raceType === race.raceType))
        )
    )
}
