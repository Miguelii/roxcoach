import type { ActivityDTO } from '@roxcoach/bff/modules/training/types'
import { daysBetween, shortDateLabel } from '@/modules/calendar/date-utils'

export type RunLabels = { first: string; second: string }

const PLACE_LABELS: RunLabels = { first: 'First run', second: 'Second run' }

const yearOf = (iso: string) => iso.slice(0, 4)

export const dateLabels = (first: ActivityDTO, second: ActivityDTO): RunLabels => {
    if (first.localDate === second.localDate) return PLACE_LABELS

    const withYear = yearOf(first.localDate) !== yearOf(second.localDate)
    const label = (iso: string) =>
        withYear ? `${shortDateLabel(iso)} ${yearOf(iso)}` : shortDateLabel(iso)
    return { first: label(first.localDate), second: label(second.localDate) }
}

export const nameLabels = (first: ActivityDTO, second: ActivityDTO): RunLabels =>
    first.name === second.name
        ? dateLabels(first, second)
        : { first: first.name, second: second.name }

export const compareCaption = (first: ActivityDTO, second: ActivityDTO) => {
    const days = daysBetween(second.localDate, first.localDate)
    if (days === 0)
        return 'Differences describe the first run against the second run, on the same day.'

    const labels = dateLabels(first, second)
    const distance = Math.abs(days) === 1 ? '1 day' : `${Math.abs(days)} days`
    const direction = days > 0 ? 'earlier' : 'later'
    return `Differences describe the ${labels.first} run against the ${labels.second} run, ${distance} ${direction}.`
}
