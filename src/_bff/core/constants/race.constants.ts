export const RACE_TYPES = ['hyrox', 'running', 'other', 'triathlon', 'duathlon', 'ironman'] as const

export type RaceType = (typeof RACE_TYPES)[number]
