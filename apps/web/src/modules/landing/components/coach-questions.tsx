'use client'

import { useState } from 'react'
import {
    IconCalendarWeek,
    IconChevronLeft,
    IconChevronRight,
    IconFlag,
    IconTrendingUp,
} from '@tabler/icons-react'
import { COACH_QUESTIONS } from '@/modules/landing/constants/landing.constants'

const QUESTION_ICONS = [IconFlag, IconTrendingUp, IconCalendarWeek]

const ARROW_CLASSES =
    'flex size-11 items-center justify-center rounded-full bg-card shadow-soft transition-[transform,background-color] duration-200 ease-spring outline-none hover:bg-paper focus-visible:ring-3 focus-visible:ring-ring active:scale-[0.95] sm:size-9'

export function CoachQuestions() {
    const [index, setIndex] = useState(0)
    const count = COACH_QUESTIONS.length
    const current = COACH_QUESTIONS[index]
    const QuestionIcon = QUESTION_ICONS[index]

    return (
        <section
            aria-labelledby="coach-questions-title"
            className="grid gap-8 border-y border-hairline bg-card px-6 py-14 sm:px-11 md:grid-cols-[200px_minmax(0,1fr)] md:gap-10 md:py-18"
        >
            <QuestionIcon className="size-24 md:size-45" stroke={0.35} aria-hidden="true" />
            <div className="flex flex-col justify-between gap-10 md:pl-5">
                <div aria-live="polite" className="flex min-h-40 flex-col gap-6">
                    <h2
                        id="coach-questions-title"
                        className="text-sm font-medium text-muted-foreground"
                    >
                        Questions your coach can answer
                    </h2>
                    <p
                        data-testid="coach-question"
                        className="max-w-140 text-2xl leading-snug font-medium tracking-tight text-balance sm:text-[32px]"
                    >
                        {current.question}
                    </p>
                    <p className="max-w-110 leading-7 text-muted-foreground">{current.source}</p>
                </div>
                <div className="flex justify-end gap-3.5">
                    <button
                        type="button"
                        data-testid="coach-question-previous"
                        aria-label="Previous question"
                        onClick={() => setIndex((index + count - 1) % count)}
                        className={ARROW_CLASSES}
                    >
                        <IconChevronLeft className="size-5" aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        data-testid="coach-question-next"
                        aria-label="Next question"
                        onClick={() => setIndex((index + 1) % count)}
                        className={ARROW_CLASSES}
                    >
                        <IconChevronRight className="size-5" aria-hidden="true" />
                    </button>
                </div>
            </div>
        </section>
    )
}
