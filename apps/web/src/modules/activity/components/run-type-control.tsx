'use client'

import type { RunType, RunTypeRules } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import type { ActivityDTO } from '@roxcoach/bff/modules/training/types'
import { RunTypeRulesDetails } from '@/components/run-type-rules-details'
import { Button } from '@/components/ui/button'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select'

type RunTypeChoice = RunType | 'none'

type Props = {
    activityId: string
    runType: ActivityDTO['runType']
    manual: boolean
    // Undefined until the goals load, or when they fail to.
    rules: RunTypeRules | undefined
    onChange: (value: RunTypeChoice | 'auto') => void
    pending: boolean
}

const OPTIONS: { value: RunTypeChoice; label: string }[] = [
    { value: 'long', label: 'Long run' },
    { value: 'fast', label: 'Fast run' },
    { value: 'chill', label: 'Chill run' },
    { value: 'none', label: 'None' },
]

export function RunTypeControl({ activityId, runType, manual, rules, onChange, pending }: Props) {
    const value: RunTypeChoice = runType ?? 'none'
    const triggerId = `run-type-${activityId}`

    return (
        <section aria-label="Run type" className="space-y-2">
            <label htmlFor={triggerId} className="eyebrow text-muted-foreground">
                Run type
            </label>
            <Select
                value={value}
                disabled={pending}
                onValueChange={(next) => {
                    const picked = OPTIONS.find((option) => option.value === next)
                    if (picked && picked.value !== value) onChange(picked.value)
                }}
            >
                <SelectTrigger id={triggerId} data-testid="run-type-select" className="min-w-40">
                    <SelectValue>
                        {OPTIONS.find((option) => option.value === value)?.label}
                    </SelectValue>
                </SelectTrigger>
                <SelectContent>
                    {OPTIONS.map((option) => (
                        <SelectItem
                            key={option.value}
                            value={option.value}
                            data-testid={`run-type-option-${option.value}`}
                        >
                            {option.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            {manual && (
                <p
                    data-testid="run-type-hint"
                    className="flex items-center gap-2 text-sm text-muted-foreground"
                >
                    Set by you
                    <Button
                        variant="link"
                        size="sm"
                        className="h-auto p-0"
                        data-testid="run-type-reset"
                        disabled={pending}
                        onClick={() => onChange('auto')}
                    >
                        Use my rules
                    </Button>
                </p>
            )}
            {rules === undefined ? null : <RunTypeRulesDetails rules={rules} />}
        </section>
    )
}
