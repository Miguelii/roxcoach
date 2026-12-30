import { createSerializer } from 'nuqs/server'
import { z } from 'zod'
import {
    COMPARE_SEARCH_PARAMS,
    type ComparedIds,
} from '@/modules/compare-runs/constants/compare-runs.constants'

const idSchema = z.uuid().nullable()

export const comparedIds = ({ first, second }: ComparedIds): ComparedIds | null => {
    if (!idSchema.safeParse(first).success || !idSchema.safeParse(second).success) return null
    return { first, second: second === first ? null : second }
}

const serializeCompareSearchParams = createSerializer(COMPARE_SEARCH_PARAMS)

export const compareRunsHref = (firstId: string, from: string) =>
    serializeCompareSearchParams('/activities/compare', { first: firstId, from })
