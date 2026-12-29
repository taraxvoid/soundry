import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'
import { parse as parseYaml } from 'yaml'
import { isEndAfterStart, TIME_RE } from '../src/utils/times'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const EVENTS_DIR = join(ROOT, 'src', 'content', 'events')
const CMS_CONFIG = join(ROOT, 'public', 'admin', 'config.yml')
const PRICE_RE = /^\d+(\.\d+)?$/
const LINK_RE = /^https?:\/\/\S+\.\S+$/

describe('events', () => {
    const files = readdirSync(EVENTS_DIR).filter((f) => f.endsWith('.yaml'))

    test('there is at least one event file', () => {
        expect(files.length).toBeGreaterThan(0)
    })

    describe('TIME_RE format', () => {
        const valid = ['00:00', '09:00', '18:00', '23:59', '20:30']
        const invalid = [
            '24:00', // end-of-day sentinel is NOT 24:00
            '23:60', // invalid minute
            '9:00', // bare hours
            '6pm', // 12h
            '18:00:00', // includes seconds
            '',
        ]
        test.each(valid)('accepts %s', (t) => {
            expect(t).toMatch(TIME_RE)
        })
        test.each(invalid)('rejects %s', (t) => {
            expect(t).not.toMatch(TIME_RE)
        })
    })

    describe('isEndAfterStart', () => {
        test.each([
            ['18:00', '19:30', true],
            ['09:00', '10:00', true],
            ['18:00', undefined, true],
            ['18:00', '', true],
            ['18:00', '18:00', false],
            ['18:00', '08:00', false],
        ])('%s to %s is %s', (time, endTime, expected) => {
            expect(isEndAfterStart(time, endTime)).toBe(expected)
        })
    })

    for (const file of files) {
        const data = parseYaml(readFileSync(join(EVENTS_DIR, file), 'utf8'))

        describe(file, () => {
            test('has required fields', () => {
                expect(typeof data.title).toBe('string')
                expect(data.title.length).toBeGreaterThan(0)
                expect(typeof data.location).toBe('string')
                expect(data.location.length).toBeGreaterThan(0)
                expect(typeof data.description).toBe('string')
                expect(data.description.length).toBeGreaterThan(0)
            })

            test('date is YYYY-MM-DD', () => {
                const dateStr =
                    typeof data.date === 'string'
                        ? data.date
                        : data.date?.toISOString?.().slice(0, 10)
                expect(dateStr).toMatch(/^\d{4}-\d{2}-\d{2}$/)
            })

            test('time is strict 24h HH:MM (00:00-23:59)', () => {
                expect(String(data.time)).toMatch(TIME_RE)
            })

            test('endTime, if present, is strict 24h HH:MM', () => {
                if (!data.endTime) return
                expect(String(data.endTime)).toMatch(TIME_RE)
            })

            test('endTime, if present, is after the start time', () => {
                expect(isEndAfterStart(data.time, data.endTime)).toBe(true)
            })

            test('rsvpLink, if present, is a full http(s) link', () => {
                if (!data.rsvpLink) return
                expect(data.rsvpLink).toMatch(LINK_RE)
            })

            test('price is a numeric string if present', () => {
                if (data.price === undefined) return
                expect(String(data.price)).toMatch(PRICE_RE)
            })
        })
    }
})

// The CMS has to reject what the event checks above reject, or an editor's
// entry saves fine and then fails CI
describe('CMS fields', () => {
    const { collections } = parseYaml(readFileSync(CMS_CONFIG, 'utf8'))
    const { fields } = collections.find(
        (c: { name: string }) => c.name === 'events',
    )
    const getField = (name: string) =>
        fields.find((f: { name: string }) => f.name === name)
    const getPattern = (name: string) => new RegExp(getField(name).pattern?.[0])

    // Decap skips the pattern when an optional field is blank
    test.each(['title', 'location', 'description', 'price'])(
        '%s cannot be left blank',
        (name) => {
            expect(getField(name).required).not.toBe(false)
        },
    )

    describe.each(['title', 'location', 'description'])('%s', (name) => {
        test('accepts text, over several lines too', () => {
            expect('A great show').toMatch(getPattern(name))
            expect('\n\nA great show\n').toMatch(getPattern(name))
        })
        test.each([' ', '   ', '\n \n'])('rejects %j', (value) => {
            expect(value).not.toMatch(getPattern(name))
        })
    })

    describe('price', () => {
        test.each(['0', '10', '12.50'])('accepts %s', (value) => {
            expect(value).toMatch(PRICE_RE)
            expect(value).toMatch(getPattern('price'))
        })
        test.each(['FREE', 'free', '$10', '10 dollars', '5-10', '10.', ''])(
            'rejects "%s"',
            (value) => {
                expect(value).not.toMatch(PRICE_RE)
                expect(value).not.toMatch(getPattern('price'))
            },
        )
    })

    describe('rsvpLink', () => {
        test('can be left blank', () => {
            expect(getField('rsvpLink').required).toBe(false)
        })
        test.each([
            'https://example.com',
            'http://example.com/a?b=c#d',
            'https://www.eventbrite.com/e/some-show-123',
        ])('accepts %s', (value) => {
            expect(value).toMatch(LINK_RE)
            expect(value).toMatch(getPattern('rsvpLink'))
        })
        test.each([
            'asdf',
            'www.example.com',
            'https://',
            'https://asdf',
            'javascript:alert(1)',
            'see https://example.com',
            'https://example.com and more',
        ])('rejects "%s"', (value) => {
            expect(value).not.toMatch(LINK_RE)
            expect(value).not.toMatch(getPattern('rsvpLink'))
        })
    })
})
