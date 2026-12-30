import type { RecordType } from '@/modules/activity/utils/strength.utils'

export const DENSITY_HINT =
    'Total volume divided by the workout time. Higher means more work packed into each minute.'

export const RECORD_LABELS: Record<RecordType, string> = {
    weight: 'Weight',
    e1rm: '1RM',
    'set-volume': 'Set volume',
    volume: 'Volume',
}
