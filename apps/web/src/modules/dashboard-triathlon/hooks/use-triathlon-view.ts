'use client'

import { useQueryState } from 'nuqs'
import { TRIATHLON_VIEW_PARSER } from '@/modules/dashboard/constants/dashboard.constants'

export function useTriathlonView() {
    const [view, setView] = useQueryState(
        'view',
        TRIATHLON_VIEW_PARSER.withOptions({ history: 'replace' })
    )
    return { view, setView }
}
