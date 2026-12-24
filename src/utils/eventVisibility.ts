export function isEventPast(eventDate: string, todayStr: string): boolean {
    return eventDate < todayStr
}

// Event dates are Omaha calendar dates. A UTC date would roll over at 6 or 7pm
// local time, marking an evening event as past while it's starting.
export function todayInOmaha(now: Date = new Date()): string {
    // en-CA formats as YYYY-MM-DD
    return now.toLocaleDateString('en-CA', { timeZone: 'America/Chicago' })
}
