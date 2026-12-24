import { describe, expect, test } from 'vitest'

const { isEventPast, todayInOmaha } = await import(
    '../src/utils/eventVisibility.ts'
)

describe('isEventPast', () => {
    test('returns true when the event date is before today', () => {
        expect(isEventPast('2026-06-09', '2026-06-19')).toBe(true)
    })

    test('returns false when the event date is after today', () => {
        expect(isEventPast('2026-08-04', '2026-06-19')).toBe(false)
    })

    test('returns false when the event date is today', () => {
        expect(isEventPast('2026-06-19', '2026-06-19')).toBe(false)
    })
})

describe('todayInOmaha', () => {
    test('stays on the Omaha date after UTC midnight', () => {
        // 7:30pm CST on January 8
        expect(todayInOmaha(new Date('2027-01-09T01:30:00Z'))).toBe(
            '2027-01-08',
        )
    })

    test('rolls over at Omaha midnight', () => {
        expect(todayInOmaha(new Date('2027-01-09T06:00:00Z'))).toBe(
            '2027-01-09',
        )
    })
})
