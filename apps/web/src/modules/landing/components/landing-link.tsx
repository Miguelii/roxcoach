import Link from 'next/link'
import { cn } from '@/lib/utils'

type Tone = 'dark' | 'light'

type Size = 'md' | 'lg'

type Props = {
    href: string
    label: string
    testId: string
    tone?: Tone
    size?: Size
    className?: string
}

const TONE_CLASSES: Record<Tone, string> = {
    dark: 'landing-pill-dark bg-ink text-paper hover:bg-ink/92',
    light: 'bg-card text-ink shadow-soft hover:bg-paper',
}

const SIZE_CLASSES: Record<Size, string> = {
    md: 'h-11 px-6 text-sm sm:h-10',
    lg: 'h-12 px-10 text-base sm:min-w-47',
}

export function LandingLink({ href, label, testId, tone = 'dark', size = 'md', className }: Props) {
    return (
        <Link
            href={href}
            data-testid={testId}
            className={cn(
                'inline-flex items-center justify-center rounded-full font-medium whitespace-nowrap transition-[transform,background-color] duration-200 ease-spring outline-none focus-visible:ring-3 focus-visible:ring-ring active:scale-[0.97]',
                TONE_CLASSES[tone],
                SIZE_CLASSES[size],
                className
            )}
        >
            {label}
        </Link>
    )
}
