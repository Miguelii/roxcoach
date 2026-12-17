import {
    IconActivity,
    IconActivityHeartbeat,
    IconBarbell,
    IconBike,
    IconRun,
    type Icon,
} from '@tabler/icons-react'
import type { ActivityDTO } from '@roxcoach/bff/modules/training/types'

type Category = ActivityDTO['category']

type Tone = 'blue' | 'signal' | 'plum' | 'slate' | 'green'

type KindConfig = {
    label: string
    tone: Tone
    Icon: Icon
}

/** Color and icon per training category. Color is never the only carrier of meaning. */
export const KINDS: Record<Category, KindConfig> = {
    run: { label: 'Run', tone: 'blue', Icon: IconRun },
    ride: { label: 'Ride', tone: 'green', Icon: IconBike },
    strength: { label: 'Strength', tone: 'plum', Icon: IconBarbell },
    cross: { label: 'Cross', tone: 'slate', Icon: IconActivityHeartbeat },
    other: { label: 'Other', tone: 'slate', Icon: IconActivity },
}
