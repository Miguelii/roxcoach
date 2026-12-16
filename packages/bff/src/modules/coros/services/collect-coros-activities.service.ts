import 'server-only'

import { Effect } from 'effect'
import { COROS_LIST_LIMIT } from '@roxcoach/bff/modules/coros/constants'
import type {
    CorosDateRange,
    listCorosActivities,
} from '@roxcoach/bff/modules/coros/services/coros-activities.service'
import { corosResponseError } from '@roxcoach/bff/modules/coros/services/coros-request.service'
import type { CorosActivity } from '@roxcoach/bff/modules/coros/types'
import { addDays } from '@roxcoach/bff/core/utils/week-dates.utils'

export type ListCorosRange = (range: CorosDateRange) => ReturnType<typeof listCorosActivities>

const DAY_MS = 86_400_000

const middleOf = (range: CorosDateRange) =>
    addDays(range.from, Math.floor((Date.parse(range.to) - Date.parse(range.from)) / DAY_MS / 2))

// A full answer may be truncated, so its range is split until every answer has room to spare. The
// order of one answer is not documented: sorting here is what makes the sync oldest first.
export const collectCorosActivities = Effect.fn('collectCorosActivities')(function* (
    range: CorosDateRange,
    list: ListCorosRange
) {
    const pending = [range]
    const byId = new Map<string, CorosActivity>()
    for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
        const activities = yield* list(next)
        if (activities.length < COROS_LIST_LIMIT) {
            for (const activity of activities) byId.set(activity.id, activity)
            continue
        }
        if (next.from >= next.to)
            return yield* corosResponseError('COROS may have truncated the activities of one day')
        const middle = middleOf(next)
        pending.push({ from: next.from, to: middle }, { from: addDays(middle, 1), to: next.to })
    }
    return [...byId.values()].toSorted((a, b) => a.localDate.localeCompare(b.localDate))
})
