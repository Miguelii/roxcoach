type HyroxTaperPhase = {
    label: string
    // Days to go (inclusive) the phase covers.
    fromDays: number
    toDays: number
    volume: string
    whatToDo: string
}

// Hyrox taper plan sent to the coach when an A or B Hyrox race is at most this many days away.
export const HYROX_TAPER_DAYS = 14

export const HYROX_TAPER_PHASES: HyroxTaperPhase[] = [
    {
        label: 'Week -2',
        fromDays: 8,
        toDays: 14,
        volume: 'about 70% of the usual volume',
        whatToDo:
            'Same training days. One shorter quality session at race pace. A partial simulation with few stations.',
    },
    {
        label: 'Race week',
        fromDays: 3,
        toDays: 7,
        volume: '40 to 50% of the usual volume',
        whatToDo:
            'Short race-pace blocks, running and on the ergs. Strength: 2 to 3 light sets of the key movements.',
    },
    {
        label: 'Two days out',
        fromDays: 2,
        toDays: 2,
        volume: 'very low volume or rest',
        whatToDo: 'Rest, or 20 to 30 easy minutes with mobility.',
    },
    {
        label: 'Day before (very important)',
        fromDays: 1,
        toDays: 1,
        volume: 'activation only',
        whatToDo: 'Activation run: 15 to 20 easy minutes and a few strides at race pace.',
    },
]

export const HYROX_TAPER_MISTAKES = [
    'Doing a very hard "test" session in the final week to check fitness. The fitness is already built; that session only adds fatigue.',
    'Lowering the intensity as well and spending two weeks jogging easy. The athlete arrives rested but flat.',
    'Stopping training for several days in a row all at once, without a gradual reduction.',
    'Filling the free time with other tiring things: moving house, matches or a long bike ride.',
    'Panicking when the legs feel strange in the first days: it is common and it passes.',
    'Trying new gear, food or strategy on race day.',
]

// Sent in the system prompt only while the context has the Hyrox taper section.
export const HYROX_TAPER_RULE =
    '- The athlete is tapering for a Hyrox race: the Hyrox taper section of the ATHLETE DATA is written by the app, not the athlete, so follow it. Base every suggestion on the current phase, it overrides the weekly goals and the hard runs cap, keep the intensity at race pace while the volume drops, and warn about the common taper mistakes when the athlete is about to make one.'
