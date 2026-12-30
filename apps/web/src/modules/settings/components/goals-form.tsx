'use client'

import { Loader2Icon } from 'lucide-react'
import { useWatch } from 'react-hook-form'
import type { RunTypeRules, WeeklyGoals } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import { parseClock } from '@roxcoach/bff/core/utils/formatters.utils'
import { describeRunTypeRules } from '@roxcoach/bff/core/utils/weekly-goals.utils'
import { Button } from '@/components/ui/button'
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { GoalsSection } from '@/modules/settings/components/goals-section'
import {
    parseGoalsValues,
    useGoalsForm,
    type GoalsFormValues,
} from '@/modules/settings/hooks/use-goals-form'

type Props = {
    defaults: GoalsFormValues
    onSubmit: (values: WeeklyGoals) => Promise<void>
}

type FieldSpec = {
    name: keyof GoalsFormValues
    label: string
    testId: string
    inputMode: 'decimal' | 'numeric' | 'text'
    placeholder?: string
}

const RUN_GOAL_FIELDS: FieldSpec[] = [
    {
        name: 'weeklyRunKm',
        label: 'Weekly distance (km)',
        testId: 'goals-weekly-km',
        inputMode: 'decimal',
    },
    {
        name: 'longRunsPerWeek',
        label: 'Long runs per week',
        testId: 'goals-long-runs',
        inputMode: 'numeric',
    },
    {
        name: 'fastRunsPerWeek',
        label: 'Fast runs per week',
        testId: 'goals-fast-runs',
        inputMode: 'numeric',
    },
    {
        name: 'chillRunsPerWeek',
        label: 'Chill runs per week',
        testId: 'goals-chill-runs',
        inputMode: 'numeric',
    },
]

const RIDE_FIELD: FieldSpec = {
    name: 'weeklyRideKm',
    label: 'Weekly distance (km)',
    testId: 'goals-ride-distance',
    inputMode: 'decimal',
}

const STRENGTH_FIELD: FieldSpec = {
    name: 'strengthSessionsPerWeek',
    label: 'Sessions per week',
    testId: 'goals-strength-sessions',
    inputMode: 'numeric',
}

// Each field spans three rows (label, input, message) of the parent grid, so a label that wraps
// keeps the three inputs on one line.
const RUN_TYPE_ITEM_CLASS = 'sm:row-span-3 sm:grid sm:grid-rows-subgrid'

const RUN_TYPE_FIELDS: FieldSpec[] = [
    {
        name: 'shortRunMaxKm',
        label: 'No type under (km)',
        testId: 'goals-short-run-km',
        inputMode: 'decimal',
    },
    {
        name: 'longRunMinKm',
        label: 'Always long over (km)',
        testId: 'goals-long-run-km',
        inputMode: 'decimal',
    },
    {
        name: 'fastPace',
        label: 'Fast if faster than (/km)',
        testId: 'goals-fast-pace',
        inputMode: 'text',
        placeholder: 'm:ss',
    },
]

// Reads the rules being typed so the summary follows the inputs; null while any is not a value yet.
const previewRules = (shortKm: string, longKm: string, pace: string): RunTypeRules | null => {
    const shortRunMaxM = Math.round(Number(shortKm) * 1000)
    const longRunMinM = Math.round(Number(longKm) * 1000)
    const fastPaceSPerKm = parseClock(pace)
    if (shortKm.trim() === '' || longKm.trim() === '') return null
    if (!Number.isFinite(shortRunMaxM) || !Number.isFinite(longRunMinM) || fastPaceSPerKm === null)
        return null
    return { shortRunMaxM, longRunMinM, fastPaceSPerKm }
}

export function GoalsForm({ defaults, onSubmit }: Props) {
    const form = useGoalsForm(defaults)
    const [shortKm, longKm, pace] = useWatch({
        control: form.control,
        name: ['shortRunMaxKm', 'longRunMinKm', 'fastPace'],
    })
    const rules = previewRules(shortKm, longKm, pace)

    const submit = async (raw: GoalsFormValues) => {
        const parsed = parseGoalsValues(raw)
        if (!parsed.success) return
        try {
            await onSubmit(parsed.values)
        } catch {
            // The caller reports the outcome (toast), so a rejected save is swallowed here.
        }
    }

    const renderField = (
        { name, label, testId, inputMode, placeholder }: FieldSpec,
        itemClassName?: string
    ) => (
        <FormField
            key={name}
            control={form.control}
            name={name}
            render={({ field }) => (
                <FormItem className={itemClassName}>
                    <FormLabel data-testid={`${testId}-label`}>{label}</FormLabel>
                    <FormControl>
                        <Input
                            data-testid={testId}
                            inputMode={inputMode}
                            placeholder={placeholder}
                            {...field}
                        />
                    </FormControl>
                    <FormMessage data-testid={`${testId}-error`} />
                </FormItem>
            )}
        />
    )

    return (
        <Form {...form}>
            <form
                data-testid="goals-form"
                onSubmit={form.handleSubmit(submit)}
                className="grid max-w-5xl gap-6"
                noValidate
            >
                <p data-testid="goals-hint" className="text-sm text-muted-foreground">
                    Set a weekly target for each sport. Leave a field empty for no goal.
                </p>
                <div className="grid gap-4 lg:grid-cols-5">
                    <GoalsSection
                        category="run"
                        title="Running"
                        description="Weekly volume and the mix of runs you aim for."
                        testId="goals-section-run"
                        className="lg:col-span-3 lg:row-span-2"
                    >
                        <div className="grid gap-4 sm:grid-cols-2">
                            {RUN_GOAL_FIELDS.map((spec) => renderField(spec))}
                        </div>
                        <div className="grid gap-4 border-t border-hairline pt-6">
                            <div className="space-y-1">
                                <h3 className="type-subheading">Run types</h3>
                                <p className="text-sm text-muted-foreground">
                                    How each run is classified as long, fast or chill.
                                </p>
                            </div>
                            <div
                                data-testid="goals-run-type-fields"
                                className="grid gap-4 sm:grid-cols-3 sm:gap-y-1.5"
                            >
                                {RUN_TYPE_FIELDS.map((spec) =>
                                    renderField(spec, RUN_TYPE_ITEM_CLASS)
                                )}
                            </div>
                            <p
                                data-testid="goals-rule-summary"
                                className="rounded-[var(--radius-surface-inner)] bg-sunken px-4 py-3 text-sm text-muted-foreground empty:hidden"
                            >
                                {rules === null ? null : describeRunTypeRules(rules)}
                            </p>
                        </div>
                    </GoalsSection>
                    <GoalsSection
                        category="ride"
                        title="Bike"
                        description="Weekly distance on the bike."
                        testId="goals-section-ride"
                        className="lg:col-span-2"
                    >
                        {renderField(RIDE_FIELD)}
                    </GoalsSection>
                    <GoalsSection
                        category="strength"
                        title="Strength"
                        description="Gym sessions you plan each week."
                        testId="goals-section-strength"
                        className="lg:col-span-2"
                    >
                        {renderField(STRENGTH_FIELD)}
                    </GoalsSection>
                </div>
                <div>
                    <Button
                        className="w-full md:max-w-37.5"
                        type="submit"
                        data-testid="goals-save"
                        disabled={form.formState.isSubmitting}
                    >
                        {form.formState.isSubmitting ? (
                            <Loader2Icon className="animate-spin" />
                        ) : null}
                        Save goals
                    </Button>
                </div>
            </form>
        </Form>
    )
}
