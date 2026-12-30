export interface EventData {
    title: string
    date: string
    time: string
    endTime?: string
    location: string
    description: string
    price: string
    revision?: number
}

function formatICSTime(time: string): string {
    const [h, m] = time.split(':')
    return `${h.padStart(2, '0')}${m.padStart(2, '0')}00`
}

// Date and time together, since a late event's default end is the next day.
// UTC here is only for the arithmetic: the result is still Omaha local time.
function ninetyMinutesAfter(date: string, time: string): string {
    const end = new Date(`${date}T${time}:00Z`)
    end.setUTCMinutes(end.getUTCMinutes() + 90)
    return end.toISOString().slice(0, 19).replace(/[-:]/g, '')
}

function stamp(): string {
    return `${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`
}

function buildVEvent(data: EventData, slug: string): string {
    const dateStr = data.date.replace(/-/g, '')
    const startTime = formatICSTime(data.time)
    const end = data.endTime
        ? `${dateStr}T${formatICSTime(data.endTime)}`
        : ninetyMinutesAfter(data.date, data.time)
    const priceNote =
        data.price === '0' ? 'Free admission' : `$${data.price} admission`
    const desc = [data.description, priceNote].join(' | ').replace(/\n/g, '\\n')

    return [
        'BEGIN:VEVENT',
        `UID:${slug}@soundryomaha.org`,
        `DTSTAMP:${stamp()}`,
        `DTSTART;TZID=America/Chicago:${dateStr}T${startTime}`,
        `DTEND;TZID=America/Chicago:${end}`,
        `SUMMARY:Soundry - ${data.title}`,
        `DESCRIPTION:${desc}`,
        `LOCATION:${data.location}`,
        'URL:https://soundryomaha.org/',
        'STATUS:CONFIRMED',
        `SEQUENCE:${data.revision ?? 0}`,
        'END:VEVENT',
    ].join('\r\n')
}

export function generateEventICS(data: EventData, slug: string): string {
    return [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Soundry//Omaha Soundry Events//EN',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
        `X-WR-CALNAME:${data.title}`,
        'X-WR-TIMEZONE:America/Chicago',
        buildVEvent(data, slug),
        'END:VCALENDAR',
    ].join('\r\n')
}

export function generateFeedICS(
    events: Array<{ data: EventData; id: string }>,
): string {
    const vevents = events
        .map(({ data, id }) => buildVEvent(data, id))
        .join('\r\n')
    return [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Soundry//Omaha Soundry Events//EN',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
        'X-WR-CALNAME:Soundry Events',
        'X-WR-TIMEZONE:America/Chicago',
        vevents,
        'END:VCALENDAR',
    ].join('\r\n')
}
