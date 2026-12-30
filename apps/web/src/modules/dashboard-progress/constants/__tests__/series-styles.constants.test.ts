import { describe, expect, it } from 'vitest'
import { REPS_COLOR } from '@/modules/dashboard-progress/constants/series-styles.constants'

describe('series styles', () => {
    it('colours reps plum, as strength work', () => {
        expect(REPS_COLOR).toBe('var(--color-plum)')
    })
})
