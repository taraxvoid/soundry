import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')

// ---------------------------------------------------------------------------
// Build smoke test
// ---------------------------------------------------------------------------
//
// Asserts against dist/ rather than building it itself - matches
// queeromaha's and synthomaha's test/build.test.ts. Every caller of
// test:unit (test, test:push, voidflow's CI) already runs `bun run build`
// first.

describe('astro build', () => {
    test('dist/ was produced by a prior `bun run build`', () => {
        const distDir = join(ROOT, 'dist')
        expect(
            existsSync(distDir),
            'dist/ not found - run `bun run build` before this test',
        ).toBe(true)

        const entries = readdirSync(distDir)
        expect(entries.length).toBeGreaterThan(0)
        expect(existsSync(join(distDir, 'index.html'))).toBe(true)
        expect(existsSync(join(distDir, 'events.ics'))).toBe(true)
    })

    test('events.ics is a valid VCALENDAR with Soundry Events name', () => {
        const ics = readFileSync(join(ROOT, 'dist', 'events.ics'), 'utf8')
        expect(ics).toContain('BEGIN:VCALENDAR')
        expect(ics).toContain('END:VCALENDAR')
        expect(ics).toContain('VERSION:2.0')
        expect(ics).toContain('X-WR-CALNAME:Soundry Events')
    })

    test('index.html contains calendar subscribe link and autodiscovery', () => {
        const html = readFileSync(join(ROOT, 'dist', 'index.html'), 'utf8')
        expect(html).toContain('calendar.google.com')
        expect(html).toContain(
            encodeURIComponent('webcal://soundryomaha.org/events.ics'),
        )
        expect(html).toContain('rel="alternate"')
        expect(html).toContain('type="text/calendar"')
        expect(html).toContain('/events.ics')
    })

    test('the signup form posts to the Worker', () => {
        const html = readFileSync(join(ROOT, 'dist', 'index.html'), 'utf8')
        expect(html).toContain('action="/api/signup"')
        expect(html).not.toContain('data-netlify')
    })

    test('robots.txt and llms.txt reference the real site domain', () => {
        const robots = readFileSync(join(ROOT, 'dist', 'robots.txt'), 'utf8')
        expect(robots).toContain('Sitemap: https://soundryomaha.org/')

        const llms = readFileSync(join(ROOT, 'dist', 'llms.txt'), 'utf8')
        expect(llms).toContain('https://soundryomaha.org/')
    })

    test('per-event ics files are generated', () => {
        const eventsIcsDir = join(ROOT, 'dist', 'events')
        expect(existsSync(eventsIcsDir)).toBe(true)
        const icsFiles = readdirSync(eventsIcsDir).filter((f) =>
            f.endsWith('.ics'),
        )
        expect(icsFiles.length).toBeGreaterThan(0)
    })
})
