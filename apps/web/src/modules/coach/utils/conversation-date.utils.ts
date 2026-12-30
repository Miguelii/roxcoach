const DAY_MS = 24 * 60 * 60 * 1000
const TIME_FORMAT: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' }
const DAY_FORMAT: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
const DAY_YEAR_FORMAT: Intl.DateTimeFormatOptions = { ...DAY_FORMAT, year: 'numeric' }

const startOfDay = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()

// "10:00 AM" today, "Yesterday", "Nov 19" this year and "Nov 19, 2025" before, in the browser
// timezone. Empty for a value that is not a date.
export const formatConversationDate = (value: string, now: Date = new Date()): string => {
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return ''
    // Rounded so a day with a daylight saving change still counts as one day.
    const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY_MS)
    if (days === 0) return date.toLocaleTimeString('en-US', TIME_FORMAT)
    if (days === 1) return 'Yesterday'
    const format = date.getFullYear() === now.getFullYear() ? DAY_FORMAT : DAY_YEAR_FORMAT
    return date.toLocaleDateString('en-US', format)
}
