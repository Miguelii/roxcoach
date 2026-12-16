import { MULTISPORT_RACE_TYPES, type RaceType } from '@roxcoach/bff/core/constants/race.constants'
import type { TriathlonRaceDTO } from '@roxcoach/bff/modules/training/types/progress'
import { RaceBanner } from '@/modules/dashboard/progress/race-banner'
import { RACE_TYPE_LABELS } from '@/modules/races/utils'

type Props = {
    race: TriathlonRaceDTO
}

const isMultisport = (raceType: RaceType) =>
    MULTISPORT_RACE_TYPES.some((multisportType) => multisportType === raceType)

export function NextRace({ race }: Props) {
    return (
        <RaceBanner
            race={
                isMultisport(race.raceType)
                    ? { ...race, racePaceSPerKm: null, typeLabel: RACE_TYPE_LABELS[race.raceType] }
                    : race
            }
        />
    )
}
