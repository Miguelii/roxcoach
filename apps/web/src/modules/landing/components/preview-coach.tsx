import type { ComponentProps } from 'react'
import { IconArrowUp } from '@tabler/icons-react'
import { AppFrame } from '@/modules/landing/components/app-frame'
import { CoachBubbles } from '@/modules/landing/components/coach-bubbles'

const CONVERSATION: ComponentProps<typeof CoachBubbles>['messages'] = [
    { from: 'athlete', text: 'Am I on track for my 10K?' },
    {
        from: 'coach',
        text: 'Your goal is 44:59, so about 4:30 /km. You ran 32.4 km this week and your long run is done.',
    },
    { from: 'athlete', text: 'What is missing this week?' },
    { from: 'coach', text: 'One strength session: you have done 2 of the 3 you planned.' },
]

export function PreviewCoach() {
    return (
        <AppFrame section="Coach" title="Coach">
            <CoachBubbles messages={CONVERSATION} className="flex-1 md:max-w-140" />
            <div className="flex items-center justify-between gap-3 rounded-full border border-hairline py-1.5 pr-1.5 pl-4 text-[13px] text-muted-foreground">
                Ask about your training
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-paper">
                    <IconArrowUp className="size-4" aria-hidden="true" />
                </span>
            </div>
        </AppFrame>
    )
}
