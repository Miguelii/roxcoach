import { AppFrame } from '@/modules/landing/components/app-frame'
import { SportChip } from '@/modules/landing/components/sport-chip'
import { CALENDAR_DAYS } from '@/modules/landing/constants/example-data.constants'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function PreviewCalendar() {
    return (
        <AppFrame section="Calendar" title="Calendar">
            <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-hairline">
                <ul className="grid grid-cols-7 border-b border-hairline text-center text-[11px] text-muted-foreground">
                    {WEEKDAYS.map((weekday) => (
                        <li key={weekday} className="py-2">
                            {weekday}
                        </li>
                    ))}
                </ul>
                <ul className="grid flex-1 grid-cols-7 gap-px bg-hairline">
                    {CALENDAR_DAYS.map(({ day, sport, label }) => (
                        <li
                            key={day}
                            className="flex min-w-0 flex-col gap-1.5 bg-card p-1 text-[11px] md:p-2"
                        >
                            <span className="text-muted-foreground tabular-nums">{day}</span>
                            {sport && label && <SportChip sport={sport} label={label} />}
                        </li>
                    ))}
                </ul>
            </div>
        </AppFrame>
    )
}
