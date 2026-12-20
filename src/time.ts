// Durations are milliseconds and times are milliseconds since 1970 (like Date.now()), so they can be
// compared and added directly. Only requests to the API turn them into text.

export const second = 1_000
export const minute = 60 * second
export const hour = 60 * minute
export const day = 24 * hour
export const week = 7 * day

// A period to show: a span up to now (live), or a past one
export type TimeWindow =
  | { range: number; from?: never; to?: never }
  | { from: number; to: number; range?: never }

// The same period as the API's parameters
export function windowParameters(window: TimeWindow): { range: string } | { from: string; to: string } {
  return window.from === undefined
    ? { range: formatDuration(window.range) }
    : { from: new Date(window.from).toISOString(), to: new Date(window.to).toISOString() }
}

const units: [string, number][] = [
  ['w', week],
  ['d', day],
  ['h', hour],
  ['m', minute],
  ['s', second],
]

// As the API writes durations: the largest whole unit, e.g. 90 * minute → "90m", day → "1d"
export function formatDuration(duration: number): string {
  for (const [unit, size] of units) {
    if (duration >= size && duration % size === 0) {
      return `${duration / size}${unit}`
    }
  }
  throw new Error(`${duration} ms isn't a whole number of seconds`)
}

// For lists: the time if it was today, otherwise with the date
export function formatTime(time: number): string {
  const date = new Date(time)
  const isToday = date.toDateString() === new Date().toDateString()
  return date.toLocaleString([], { ...(!isToday && { day: '2-digit', month: 'short' }), hour: '2-digit', minute: '2-digit' })
}
