import type { Icon } from '@tabler/icons-react'

type Props = {
    icon: Icon
    badge: string
    title: string
    description: string
}

export function SectionHeading({ icon: BadgeIcon, badge, title, description }: Props) {
    return (
        <div className="flex flex-col items-center gap-4 px-5 py-14 text-center sm:py-21">
            <span className="inline-flex items-center gap-2 rounded-full bg-card px-3.5 py-1.5 text-xs font-medium shadow-soft">
                <BadgeIcon className="size-3.5" stroke={1.5} aria-hidden="true" />
                {badge}
            </span>
            <h2 className="max-w-150 text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl sm:leading-[1.25]">
                {title}
            </h2>
            <p className="max-w-125 leading-7 text-balance text-muted-foreground">{description}</p>
        </div>
    )
}
