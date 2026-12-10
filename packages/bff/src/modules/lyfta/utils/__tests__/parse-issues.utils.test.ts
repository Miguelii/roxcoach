// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { formatLyftaParseIssues } from '@roxcoach/bff/modules/lyfta/utils/parse-issues.utils'

describe('formatLyftaParseIssues', () => {
    it('lists each issue with its workout, received and expected values', () => {
        expect(
            formatLyftaParseIssues([
                {
                    path: 'workouts.0.weight_unit',
                    workout: 'workout 7 on "2026-11-20 19:14:52"',
                    received: 'null',
                    expected: '"kg", "lb" or "lbs" (any case), required because body_weight is 100',
                },
                { path: 'pagination', received: 'current_page 1', expected: 'current_page 2' },
            ])
        ).toBe(
            'workouts.0.weight_unit (workout 7 on "2026-11-20 19:14:52") received null, expected "kg", "lb" or "lbs" (any case), required because body_weight is 100; pagination received current_page 1, expected current_page 2'
        )
    })

    it('lists the first 10 issues and counts the rest', () => {
        const issues = Array.from({ length: 12 }, (_, index) => ({
            path: `workouts.${index}.title`,
            received: '""',
            expected: 'a non-blank string',
        }))

        const message = formatLyftaParseIssues(issues)

        expect(message).toContain('workouts.9.title')
        expect(message).not.toContain('workouts.10.title')
        expect(message.endsWith('; and 2 more issues')).toBe(true)
    })
})
