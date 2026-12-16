import { racePaceSPerKm } from '@roxcoach/bff/core/utils/race-pace.utils'
import { DAY_MS, parseIsoDate } from '@roxcoach/bff/core/utils/week-dates.utils'
import type { RaceDTO } from '@roxcoach/bff/modules/races/types'
import { pickNextEvent } from '@roxcoach/bff/modules/training/helpers/pick-next-race.helper'
import type { NextRaceDTO } from '@roxcoach/bff/modules/training/types/progress'

export function buildNextRace(races: RaceDTO[], today: string): NextRaceDTO | null {
    const race = pickNextEvent(races, today)
    if (race === null) return null

    return {
        raceId: race.id,
        name: race.name,
        raceType: race.raceType,
        raceDate: race.raceDate,
        daysLeft: Math.round(
            (parseIsoDate(race.raceDate).getTime() - parseIsoDate(today).getTime()) / DAY_MS
        ),
        targetTimeS: race.targetTimeS,
        priority: race.priority,
        racePaceSPerKm: racePaceSPerKm(race),
    }
}
