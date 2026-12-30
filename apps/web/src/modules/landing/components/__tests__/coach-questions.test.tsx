import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { CoachQuestions } from '@/modules/landing/components/coach-questions'
import { COACH_QUESTIONS } from '@/modules/landing/constants/landing.constants'

describe('CoachQuestions', () => {
    it('goes through the questions in both directions and wraps around', () => {
        render(<CoachQuestions />)
        const question = screen.getByTestId('coach-question')
        expect(question).toHaveTextContent(COACH_QUESTIONS[0].question)

        fireEvent.click(screen.getByTestId('coach-question-previous'))
        expect(question).toHaveTextContent(COACH_QUESTIONS.at(-1)?.question ?? '')

        fireEvent.click(screen.getByTestId('coach-question-next'))
        expect(question).toHaveTextContent(COACH_QUESTIONS[0].question)
    })
})
