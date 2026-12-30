'use client'

import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useRaceForm, type RaceFormValues } from '@/modules/races/hooks/use-race-form'
import { PRIORITY_LABELS, RACE_TYPE_LABELS } from '@/modules/races/constants/race.constants'

type FormInstance = ReturnType<typeof useRaceForm>

type Props = {
    form: FormInstance
    raceType: RaceFormValues['raceType']
    showResult: boolean
}

const TYPE_OPTIONS = Object.entries(RACE_TYPE_LABELS).map(([value, label]) => ({ value, label }))
const PRIORITY_OPTIONS = Object.entries(PRIORITY_LABELS).map(([value, label]) => ({
    value,
    label: `${value}: ${label}`,
}))

export function RaceFormFields({ form, raceType, showResult }: Props) {
    return (
        <>
            <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>Name</FormLabel>
                        <FormControl>
                            <Input data-testid="race-form-name" {...field} />
                        </FormControl>
                        <FormMessage data-testid="race-form-name-error" />
                    </FormItem>
                )}
            />
            <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                    control={form.control}
                    name="raceType"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Type</FormLabel>
                            <Select value={field.value} onValueChange={field.onChange}>
                                <FormControl>
                                    <SelectTrigger data-testid="race-form-type" className="w-full">
                                        <SelectValue>
                                            {TYPE_OPTIONS.find(
                                                (option) => option.value === field.value
                                            )?.label ?? field.value}
                                        </SelectValue>
                                    </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    {TYPE_OPTIONS.map((option) => (
                                        <SelectItem
                                            key={option.value}
                                            value={option.value}
                                            data-testid={`race-form-type-option-${option.value}`}
                                        >
                                            {option.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <FormMessage data-testid="race-form-type-error" />
                        </FormItem>
                    )}
                />
                <FormField
                    control={form.control}
                    name="raceDate"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Date</FormLabel>
                            <FormControl>
                                <Input
                                    type="date"
                                    data-testid="race-form-date"
                                    data-vaul-no-drag
                                    onPointerDown={(event) => event.stopPropagation()}
                                    {...field}
                                />
                            </FormControl>
                            <FormMessage data-testid="race-form-date-error" />
                        </FormItem>
                    )}
                />
            </div>
            {raceType === 'running' ? (
                <FormField
                    control={form.control}
                    name="distanceKm"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Distance (km)</FormLabel>
                            <FormControl>
                                <Input
                                    data-testid="race-form-distance"
                                    inputMode="decimal"
                                    {...field}
                                />
                            </FormControl>
                            <FormMessage data-testid="race-form-distance-error" />
                        </FormItem>
                    )}
                />
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                    control={form.control}
                    name="targetTime"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Goal time (h:mm:ss)</FormLabel>
                            <FormControl>
                                <Input
                                    data-testid="race-form-goal"
                                    placeholder="1:10:00"
                                    {...field}
                                />
                            </FormControl>
                            <FormMessage data-testid="race-form-goal-error" />
                        </FormItem>
                    )}
                />
                <FormField
                    control={form.control}
                    name="priority"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Priority</FormLabel>
                            <Select value={field.value} onValueChange={field.onChange}>
                                <FormControl>
                                    <SelectTrigger
                                        data-testid="race-form-priority"
                                        className="w-full"
                                    >
                                        <SelectValue>
                                            {PRIORITY_OPTIONS.find(
                                                (option) => option.value === field.value
                                            )?.label ?? field.value}
                                        </SelectValue>
                                    </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    {PRIORITY_OPTIONS.map((option) => (
                                        <SelectItem key={option.value} value={option.value}>
                                            {option.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <FormMessage data-testid="race-form-priority-error" />
                        </FormItem>
                    )}
                />
            </div>
            {showResult ? (
                <FormField
                    control={form.control}
                    name="resultTime"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Result time (h:mm:ss)</FormLabel>
                            <FormControl>
                                <Input
                                    data-testid="race-form-result"
                                    placeholder="1:12:30"
                                    {...field}
                                />
                            </FormControl>
                            <FormMessage data-testid="race-form-result-error" />
                        </FormItem>
                    )}
                />
            ) : null}
            <FormField
                control={form.control}
                name="location"
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>Location</FormLabel>
                        <FormControl>
                            <Input data-testid="race-form-location" {...field} />
                        </FormControl>
                        <FormMessage data-testid="race-form-location-error" />
                    </FormItem>
                )}
            />
            <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                    <FormItem>
                        <FormLabel>Notes</FormLabel>
                        <FormControl>
                            <Textarea data-testid="race-form-notes" {...field} />
                        </FormControl>
                        <FormMessage data-testid="race-form-notes-error" />
                    </FormItem>
                )}
            />
        </>
    )
}
