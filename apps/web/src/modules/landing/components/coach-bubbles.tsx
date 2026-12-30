import { cn } from '@/lib/utils'

type Message = { from: 'athlete' | 'coach'; text: string }

type Props = { messages: Message[]; className?: string }

export function CoachBubbles({ messages, className }: Props) {
    return (
        <ul className={cn('flex flex-col gap-3 text-[13px] leading-5 md:gap-4', className)}>
            {messages.map((message) => (
                <li
                    key={message.text}
                    className={cn(
                        'max-w-[85%] rounded-2xl px-3.5 py-2',
                        message.from === 'athlete'
                            ? 'self-end bg-ink text-paper'
                            : 'self-start bg-sunken'
                    )}
                >
                    {message.text}
                </li>
            ))}
        </ul>
    )
}
