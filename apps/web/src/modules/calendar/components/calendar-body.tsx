import type { CalendarItem } from '@roxcoach/bff/modules/training/types'
import { monthGrid, weekDays } from '@/modules/calendar/utils/date.utils'
import { MonthView } from '@/modules/calendar/components/month-view'
import { WeekView } from '@/modules/calendar/components/week-view'

type Props = {
    view: 'month' | 'week'
    cursor: string
    today: string
    items: CalendarItem[]
    isLoading: boolean
    onSelectDay: (date: string) => void
}

export function CalendarBody({ view, cursor, today, items, isLoading, onSelectDay }: Props) {
    return view === 'month' ? (
        <MonthView
            weeks={monthGrid(cursor)}
            month={cursor}
            today={today}
            items={items}
            isLoading={isLoading}
            onSelectDay={onSelectDay}
        />
    ) : (
        <WeekView
            days={weekDays(cursor)}
            today={today}
            items={items}
            isLoading={isLoading}
            onSelectDay={onSelectDay}
        />
    )
}
