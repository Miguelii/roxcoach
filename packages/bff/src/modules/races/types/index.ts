import type { HyroxDivision } from '@roxcoach/bff/core/constants/hyrox.constants'
import type { RaceType } from '@roxcoach/bff/core/constants/race.constants'

type RacePriority = 'A' | 'B' | 'C'
export type RaceStatus = 'upcoming' | 'completed' | 'cancelled'

export type RaceDTO = {
    id: string
    name: string
    raceType: RaceType
    raceDate: string
    location: string | null
    distanceM: number | null
    hyroxDivision: HyroxDivision | null
    targetTimeS: number
    priority: RacePriority
    status: RaceStatus
    resultTimeS: number | null
    notes: string | null
}

export type RaceInput = Omit<RaceDTO, 'id' | 'status' | 'resultTimeS'>

export type RaceFilter = { status?: RaceStatus[]; from?: string; to?: string }
