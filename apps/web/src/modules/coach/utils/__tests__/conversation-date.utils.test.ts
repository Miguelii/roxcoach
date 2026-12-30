import { describe, expect, it } from 'vitest'
import { formatConversationDate } from '@/modules/coach/utils/conversation-date.utils'

const NOW = new Date(2026, 10, 28, 18, 30)
const at = (...parts: [number, number, number, number?, number?]) =>
    new Date(parts[0], parts[1], parts[2], parts[3] ?? 0, parts[4] ?? 0).toISOString()

describe('formatConversationDate', () => {
    it('shows the time for today', () => {
        expect(formatConversationDate(at(2026, 10, 28, 10, 5), NOW)).toMatch(/^10:05\sAM$/u)
    })

    it('says yesterday for the day before, even just after midnight', () => {
        expect(formatConversationDate(at(2026, 10, 27, 23, 59), NOW)).toBe('Yesterday')
        expect(formatConversationDate(at(2026, 10, 27, 0, 1), NOW)).toBe('Yesterday')
    })

    it('shows the day for older dates of this year and adds the year before it', () => {
        expect(formatConversationDate(at(2026, 10, 19), NOW)).toBe('Nov 19')
        expect(formatConversationDate(at(2025, 11, 31), NOW)).toBe('Dec 31, 2025')
    })

    it('returns an empty string for a value that is not a date', () => {
        expect(formatConversationDate('not a date', NOW)).toBe('')
    })
})
