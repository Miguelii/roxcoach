export const RACE_TYPES = ['hyrox', 'running', 'other', 'triathlon', 'duathlon', 'ironman'] as const

export type RaceType = (typeof RACE_TYPES)[number]

// The races the Ironman dashboard counts down to.
export const MULTISPORT_RACE_TYPES = [
    'triathlon',
    'duathlon',
    'ironman',
] as const satisfies readonly RaceType[]
