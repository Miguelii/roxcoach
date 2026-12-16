const SPEED_FORMATTER = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
})

export const formatDuration = (seconds: number | null | undefined) => {
    if (seconds == null) return null
    const total = Math.round(seconds)
    const hours = Math.floor(total / 3600)
    const minutes = Math.floor((total % 3600) / 60)

    if (hours > 0) return `${hours}h ${String(minutes).padStart(2, '0')}m`
    if (minutes > 0) return `${minutes}m`
    return `${total}s`
}

export const formatClock = (seconds: number | null | undefined) => {
    if (seconds == null) return null
    const total = Math.round(seconds)
    const hours = Math.floor(total / 3600)
    const minutes = Math.floor((total % 3600) / 60)
    const secs = total % 60
    const mm = String(minutes).padStart(hours > 0 ? 2 : 1, '0')
    const ss = String(secs).padStart(2, '0')

    return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`
}

export const formatPace = (metersPerSecond: number | null | undefined) => {
    if (!metersPerSecond || metersPerSecond <= 0) return null
    return `${formatClock(1000 / metersPerSecond)} /km`
}

export const formatSpeed = (metersPerSecond: number | null | undefined) => {
    if (!metersPerSecond || metersPerSecond <= 0) return null
    return `${SPEED_FORMATTER.format(metersPerSecond * 3.6)} km/h`
}

export const formatPaceSeconds = (secondsPerKm: number | null | undefined) => {
    if (!secondsPerKm || secondsPerKm <= 0) return null
    return `${formatClock(secondsPerKm)} /km`
}

export const formatBpm = (beatsPerMinute: number | null | undefined) => {
    if (!beatsPerMinute || beatsPerMinute <= 0) return null
    return `${Math.round(beatsPerMinute)} bpm`
}

export const formatKg = (kg: number | null | undefined) => {
    if (kg == null) return null
    return `${Number(kg.toFixed(1))} kg`
}

const WHOLE_NUMBER = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 })
const COMPACT_NUMBER = new Intl.NumberFormat('en-GB', {
    notation: 'compact',
    maximumFractionDigits: 1,
})

export const formatVolumeKg = (kg: number | null | undefined) => {
    if (kg == null) return null
    return `${WHOLE_NUMBER.format(kg)} kg`
}

export const formatCompact = (value: number) => COMPACT_NUMBER.format(value)

export const formatKm = (meters: number | null | undefined) => {
    if (meters == null) return null
    return `${(meters / 1000).toFixed(1)} km`
}

export function formatKmNumber(meters: number, digits?: number): string
export function formatKmNumber(meters: number | null | undefined, digits?: number): string | null
export function formatKmNumber(meters: number | null | undefined, digits = 1) {
    if (meters == null) return null
    return String(Number((meters / 1000).toFixed(digits)))
}

export const parseClock = (text: string) => {
    const value = text.trim()
    if (/^\d+$/u.test(value)) return Number(value) * 60

    const match = /^(?:(\d+):)?(\d{1,2}):(\d{2})$/u.exec(value)
    if (!match) return null

    const [, hours = '0', minutes = '0', seconds = '0'] = match
    if (Number(seconds) > 59) return null
    // Minutes above 59 are only valid without hours (`90:00`), never in `1:75:00`.
    if (match[1] !== undefined && Number(minutes) > 59) return null

    return Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds)
}
