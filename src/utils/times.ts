export const TIME_RE = /^([01][0-9]|2[0-3]):[0-5][0-9]$/

export const TIME_ERROR = 'Must be 24h HH:MM format (e.g. 18:00)'

export const END_TIME_ERROR =
    'End time must be later than the start time, on the same day'

// Zero-padded HH:MM strings sort in time order
export function isEndAfterStart(time: string, endTime?: string): boolean {
    return !endTime || endTime > time
}
