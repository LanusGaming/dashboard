// Durations are milliseconds and times are milliseconds since 1970 (like Date.now()), so they can be
// compared and added directly. Only requests to the API turn them into text.

export const second = 1_000
export const minute = 60 * second
export const hour = 60 * minute
export const day = 24 * hour
export const week = 7 * day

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
