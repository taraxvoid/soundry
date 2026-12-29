import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'
import { parse as parseYaml } from 'yaml'
import { TIME_RE } from '../src/utils/times'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const EVENTS_DIR = join(ROOT, 'src', 'content', 'events')
const CMS_CONFIG = join(ROOT, 'public', 'admin', 'config.yml')
const PRICE_RE = /^\d+(\.\d+)?$/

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

            test('price is a numeric string if present', () => {
                if (data.price === undefined) return
                expect(String(data.price)).toMatch(PRICE_RE)
            })
        })
    }
})

// The CMS has to reject what the event checks above reject, or an editor's
// entry saves fine and then fails CI
describe('CMS price field', () => {
    const { collections } = parseYaml(readFileSync(CMS_CONFIG, 'utf8'))
    const price = collections
        .find((c: { name: string }) => c.name === 'events')
        .fields.find((f: { name: string }) => f.name === 'price')
    const cmsPattern = new RegExp(price.pattern?.[0])

    // Decap skips the pattern when an optional field is blank
    test('cannot be left blank', () => {
        expect(price.required).not.toBe(false)
    })

    test.each(['0', '10', '12.50'])('accepts %s', (value) => {
        expect(value).toMatch(PRICE_RE)
        expect(value).toMatch(cmsPattern)
    })

    test.each(['FREE', 'free', '$10', '10 dollars', '5-10', '10.', ''])(
        'rejects "%s"',
        (value) => {
            expect(value).not.toMatch(PRICE_RE)
            expect(value).not.toMatch(cmsPattern)
        },
    )
})
