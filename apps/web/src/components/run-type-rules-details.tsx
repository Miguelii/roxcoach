import { ChevronDownIcon } from 'lucide-react'
import type { RunTypeRules } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import { describeRunTypeRules } from '@roxcoach/bff/core/utils/weekly-goals.utils'
import { cn } from '@/lib/utils'

type Props = {
    rules: RunTypeRules
    className?: string
}

export function RunTypeRulesDetails({ rules, className }: Props) {
    return (
        <details className={cn('group faq-accordion', className)}>
            <summary
                data-testid="run-type-rules-toggle"
                className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-md text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden"
            >
                How run types are set
                <ChevronDownIcon
                    aria-hidden
                    className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
                />
            </summary>
            <p data-testid="run-type-rules" className="max-w-[75ch] text-sm text-muted-foreground">
                {describeRunTypeRules(rules)}
            </p>
        </details>
    )
}
