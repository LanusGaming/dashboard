import { z } from 'zod'
import { formatDuration, minute } from '../time'
import { apiQuery, withParameters } from './client'

// /api/metrics: every number about the host and the containers (management-api docs/api.md, section 5).
// data/metricsLoader.ts combines history and stream into what a widget shows.

// ---- Names

// A full metric name. The parts that depend on the machine (disks, interfaces, sensors, containers)
// are free text; the rest is checked at build time, so 'host.cpu.precent' doesn't compile.
type HostMetric =
  | `cpu.${'percent' | 'iowait'}`
  | 'load.1'
  | `memory.${'used' | 'total'}`
  | `net.${string}.${'rx' | 'tx'}`
  | `disk.${string}.${'read' | 'write' | 'busy'}`
  | `temp.${string}.${string}`
  | `fan.${string}.${string}`
  | `power.${string}`
type ContainerMetric = 'cpu.percent' | 'memory.used' | `net.${'rx' | 'tx'}` | `file.${'read' | 'write'}`

export type MetricName = `host.${HostMetric}` | `container.${string}.${ContainerMetric}`

// ---- Data (the API's history and live stream send the same shape)

// One bucket: when it starts (ms since 1970), and the average, smallest and largest value in it. A live
// sample is a point whose three values are equal.
const PointSchema = z.object({ time: z.number(), avg: z.number(), min: z.number(), max: z.number() })
export type Point = z.infer<typeof PointSchema>

// Each metric's points by its full name, oldest first. A metric without data is missing.
export const MetricsSchema = z.record(z.string(), z.array(PointSchema))
export type Metrics = z.infer<typeof MetricsSchema>

// ---- Parameters

// Which time to show, in buckets of `step`. Durations in ms, times in ms since 1970 (see time.ts).
export type MetricWindow =
  | { step: number; range: number; from?: never; to?: never } // up to now, live; range = step: one value
  | { step: number; from: number; to: number; range?: never } // a past period, not live

// ---- What can be loaded

// GET /api/metrics: the points of a period
export function metricHistoryQuery(metrics: MetricName[], window: MetricWindow) {
  const time =
    window.from === undefined
      ? { range: formatDuration(window.range) }
      : { from: new Date(window.from).toISOString(), to: new Date(window.to).toISOString() }
  return apiQuery('/api/metrics', MetricsSchema, {
    parameters: { metric: metrics, ...time, step: formatDuration(window.step) },
    staleTime: window.from === undefined ? 0 : Infinity, // up to now: always fresh; the past doesn't change
  })
}

// GET /api/metrics/stream: every second the newest point of each metric, as Metrics, in messages named
// 'metrics' (for openStream)
export function metricsStreamUrl(metrics: MetricName[]): string {
  return withParameters('/api/metrics/stream', { metric: metrics })
}

// GET /api/metrics/units: what the values of each existing metric measure, by its full name
const UnitSchema = z.enum(['percent', 'bytes', 'bytesPerSecond', 'celsius', 'rpm', 'watts', 'number'])
export type Unit = z.infer<typeof UnitSchema>

const MetricUnitsSchema = z
  .object({ items: z.array(z.object({ metric: z.string(), unit: UnitSchema })) })
  .transform((answer): Record<string, Unit> => Object.fromEntries(answer.items.map((item) => [item.metric, item.unit])))

export const metricUnitsQuery = apiQuery('/api/metrics/units', MetricUnitsSchema, {
  staleTime: 5 * minute, // changes only when containers, disks or sensors come and go
})
