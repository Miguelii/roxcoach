import type { RaceDTO } from '@roxcoach/bff/modules/races/types'

export const PRIORITY_LABELS: Record<RaceDTO['priority'], string> = {
    A: 'Main event',
    B: 'Warm-up event',
    C: 'Just for training',
}

export const RACE_TYPE_LABELS: Record<RaceDTO['raceType'], string> = {
    hyrox: 'Hyrox',
    running: 'Running',
    triathlon: 'Triathlon',
    duathlon: 'Duathlon',
    ironman: 'Ironman',
    other: 'Other',
}
