import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { DEFAULT_RUN_TYPE_RULES } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import type { WeeklyGoalProgress } from '@roxcoach/bff/core/utils/weekly-goals.utils'
import {
    WeeklyGoalsCardLoading,
    WeeklyGoalsCardView,
} from '@/modules/dashboard/components/weekly-goals-card-view'

const progressOf = (overrides: Partial<WeeklyGoalProgress> = {}): WeeklyGoalProgress => ({
    daysLeft: 4,
    distanceM: null,
    rideDistanceM: null,
    longRuns: null,
    fastRuns: null,
    chillRuns: null,
    strengthSessions: null,
    ...overrides,
})

describe('WeeklyGoalsCardView', () => {
    describe('in triathlon mode', () => {
        const progress = progressOf({
            distanceM: { goal: 40_000, done: 34_200, remaining: 5800 },
            rideDistanceM: { goal: 120_000, done: 42_000, remaining: 78_000 },
            longRuns: { goal: 1, done: 0, remaining: 1 },
            fastRuns: { goal: 1, done: 0, remaining: 1 },
            chillRuns: { goal: 2, done: 1, remaining: 1 },
            strengthSessions: { goal: 2, done: 1, remaining: 1 },
        })

        it('shows run distance, bike distance, long and fast runs and strength', () => {
            render(
                <WeeklyGoalsCardView
                    runTypeRules={DEFAULT_RUN_TYPE_RULES}
                    mode="triathlon"
                    progress={progress}
                />
            )

            expect(screen.getByTestId('weekly-goal-distance')).toHaveTextContent('Run distance')
            expect(screen.getByTestId('weekly-goal-ride')).toHaveTextContent('Bike distance')
            expect(screen.getByTestId('weekly-goal-ride-value')).toHaveTextContent('42 / 120 km')
            expect(screen.getByTestId('weekly-goal-ride-remaining')).toHaveTextContent(
                '78 km to go'
            )
            expect(screen.getByTestId('weekly-goal-strength-value')).toHaveTextContent('1 / 2')
            expect(screen.getByTestId('weekly-goal-long-remaining')).toHaveTextContent(
                'You still need a long run'
            )
            expect(screen.getByTestId('weekly-goal-fast-value')).toHaveTextContent('0 / 1')
            expect(screen.getByTestId('weekly-goal-chill')).toHaveTextContent('Chill runs')
            expect(screen.getByTestId('weekly-goal-chill-value')).toHaveTextContent('1 / 2')
            expect(screen.getByTestId('weekly-goal-chill-remaining')).toHaveTextContent(
                'You still need a chill run'
            )
        })

        it('shows long and fast runs when they are the only goals set', () => {
            render(
                <WeeklyGoalsCardView
                    runTypeRules={DEFAULT_RUN_TYPE_RULES}
                    mode="triathlon"
                    progress={progressOf({
                        longRuns: { goal: 1, done: 0, remaining: 1 },
                        fastRuns: { goal: 1, done: 0, remaining: 1 },
                        chillRuns: null,
                    })}
                />
            )

            expect(screen.queryByTestId('weekly-goals-empty')).toBeNull()
            expect(screen.getByTestId('weekly-goal-long')).toBeInTheDocument()
            expect(screen.getByTestId('weekly-goal-fast')).toBeInTheDocument()
        })

        it('orders run distance, bike distance, long, fast and chill runs, then strength', () => {
            render(
                <WeeklyGoalsCardView
                    runTypeRules={DEFAULT_RUN_TYPE_RULES}
                    mode="triathlon"
                    progress={progress}
                />
            )

            const ids = ['distance', 'ride', 'long', 'fast', 'chill', 'strength'].map((id) =>
                screen.getByTestId(`weekly-goal-${id}`)
            )
            for (const [index, row] of ids.slice(1).entries())
                expect(ids[index]?.compareDocumentPosition(row)).toBe(
                    Node.DOCUMENT_POSITION_FOLLOWING
                )
        })
    })

    it('says You still need a long run / You still need 2 long runs', () => {
        const { rerender } = render(
            <WeeklyGoalsCardView
                runTypeRules={DEFAULT_RUN_TYPE_RULES}
                mode="triathlon"
                progress={progressOf({ longRuns: { goal: 1, done: 0, remaining: 1 } })}
            />
        )
        expect(screen.getByTestId('weekly-goal-long-remaining')).toHaveTextContent(
            'You still need a long run'
        )

        rerender(
            <WeeklyGoalsCardView
                runTypeRules={DEFAULT_RUN_TYPE_RULES}
                mode="triathlon"
                progress={progressOf({ longRuns: { goal: 2, done: 0, remaining: 2 } })}
            />
        )
        expect(screen.getByTestId('weekly-goal-long-remaining')).toHaveTextContent(
            'You still need 2 long runs'
        )
    })

    it('shows Done with a check for a met goal', () => {
        render(
            <WeeklyGoalsCardView
                runTypeRules={DEFAULT_RUN_TYPE_RULES}
                mode="triathlon"
                progress={progressOf({ fastRuns: { goal: 1, done: 1, remaining: 0 } })}
            />
        )

        expect(screen.getByTestId('weekly-goal-fast-remaining')).toHaveTextContent('Done')
        expect(screen.getByTestId('weekly-goal-fast-done-icon')).toBeInTheDocument()
    })

    it('shows only the strength goal in strength mode', () => {
        render(
            <WeeklyGoalsCardView
                runTypeRules={DEFAULT_RUN_TYPE_RULES}
                mode="strength"
                progress={progressOf({
                    distanceM: { goal: 30_000, done: 0, remaining: 30_000 },
                    strengthSessions: { goal: 3, done: 2, remaining: 1 },
                })}
            />
        )

        expect(screen.getByTestId('weekly-goal-strength-value')).toHaveTextContent('2 / 3')
        expect(screen.getByTestId('weekly-goal-strength-remaining')).toHaveTextContent(
            '1 more strength session to go'
        )
        expect(screen.queryByTestId('weekly-goal-distance')).toBeNull()
    })

    it('shows the empty state linking to /goals when the mode has no goal', () => {
        render(
            <WeeklyGoalsCardView
                runTypeRules={DEFAULT_RUN_TYPE_RULES}
                mode="strength"
                progress={progressOf({ longRuns: { goal: 1, done: 0, remaining: 1 } })}
            />
        )

        expect(screen.getByTestId('weekly-goals-empty')).toHaveTextContent(
            'Set weekly goals to see what is left this week'
        )
        expect(screen.getByTestId('weekly-goals-empty-link')).toHaveAttribute('href', '/goals')
    })

    it('shows 4 days left, and Last day on Sunday', () => {
        const goals = { strengthSessions: { goal: 3, done: 0, remaining: 3 } }
        const { rerender } = render(
            <WeeklyGoalsCardView
                runTypeRules={DEFAULT_RUN_TYPE_RULES}
                mode="strength"
                progress={progressOf(goals)}
            />
        )
        expect(screen.getByTestId('weekly-goals-days-left')).toHaveTextContent('4 days left')

        rerender(
            <WeeklyGoalsCardView
                runTypeRules={DEFAULT_RUN_TYPE_RULES}
                mode="strength"
                progress={progressOf({ ...goals, daysLeft: 1 })}
            />
        )
        expect(screen.getByTestId('weekly-goals-days-left')).toHaveTextContent('Last day')
    })

    it('explains how run types are set only when a run type has a goal', () => {
        const longRuns = { goal: 1, done: 0, remaining: 1 }
        const { rerender } = render(
            <WeeklyGoalsCardView
                runTypeRules={DEFAULT_RUN_TYPE_RULES}
                mode="triathlon"
                progress={progressOf({ longRuns })}
            />
        )
        expect(screen.getByTestId('run-type-rules')).toHaveTextContent(
            'Types use distance and pace only, not heart rate.'
        )

        rerender(
            <WeeklyGoalsCardView
                runTypeRules={DEFAULT_RUN_TYPE_RULES}
                mode="triathlon"
                progress={progressOf({ distanceM: { goal: 1000, done: 0, remaining: 1000 } })}
            />
        )
        expect(screen.queryByTestId('run-type-rules')).toBeNull()
    })

    it('reserves its height while loading', () => {
        render(<WeeklyGoalsCardLoading />)

        expect(screen.getByTestId('weekly-goals-loading')).toHaveAttribute('aria-busy', 'true')
        expect(screen.getByTestId('weekly-goals-loading')).toHaveClass('min-h-40')
    })
})
