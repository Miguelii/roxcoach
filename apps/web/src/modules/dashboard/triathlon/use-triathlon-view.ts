'use client'

import { useQueryState } from 'nuqs'
import { TRIATHLON_VIEW_PARSER } from '@/modules/dashboard/constants'

// The tab lives in the URL (`view`), so a refresh and the way back from an activity keep it.
export function useTriathlonView() {
    const [view, setView] = useQueryState(
        'view',
        TRIATHLON_VIEW_PARSER.withOptions({ history: 'replace' })
    )
    return { view, setView }
}
