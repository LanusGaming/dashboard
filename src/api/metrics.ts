import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { formatDuration } from '../time'
import { request, searchParams } from './client'
import { queryClient } from './queryClient'
import { open } from './streams'
import { checkLogin } from './user'

// /api/metrics: every number about the host and the containers (management-api docs/api.md, section 5)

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

// What a metric's values measure (from /api/metrics/available, once units are wired up)
export type Unit = 'percent' | 'bytes' | 'bytesPerSecond' | 'celsius' | 'rpm' | 'watts' | 'number'

// ---- Requests

// Which time to show, in buckets of `step`. Durations in ms, times in ms since 1970 (see time.ts).
export type MetricWindow =
  | { step: number; range: number; from?: never; to?: never } // up to now, live; range = step: one value
  | { step: number; from: number; to: number; range?: never } // a past period, not live

// One widget's request: which metrics, which time, and where to send the data whenever it changes
export type MetricsRequest = {
  metrics: MetricName[]
  window: MetricWindow
  onChange: (data: MetricData) => void
}

// One bucket: when it starts, and the average, smallest and largest value in it
export type Point = { time: number; avg: number; min: number; max: number }

// Each metric's points, oldest first
export type MetricData = Record<string, Point[]>

// ---- History

const HistorySchema = z.object({
  to: z.string(),
  series: z.record(z.string(), z.array(z.tuple([z.string(), z.number(), z.number(), z.number()]))), // time, avg, min, max
})

function metricHistory(metrics: MetricName[], window: MetricWindow) {
  const time =
    window.from === undefined
      ? { range: formatDuration(window.range) }
      : { from: new Date(window.from).toISOString(), to: new Date(window.to).toISOString() }
  return queryOptions({
    queryKey: ['metrics', 'history', metrics, window],
    queryFn: () => request(`/api/metrics?${searchParams({ metric: metrics, ...time, step: formatDuration(window.step) })}`, HistorySchema),
    staleTime: window.from === undefined ? 0 : Infinity, // up to now: always fresh; the past doesn't change
  })
}

// ---- One request

// time is null right after the API started, before its collectors have measured anything
const LiveMessageSchema = z.object({ time: z.string().nullable(), values: z.record(z.string(), z.number()) })

// The values of one metric in the bucket being filled
type Bucket = { time: number; sum: number; count: number; min: number; max: number }

// Loads one request's history and keeps its data current from the stream. The stream opens first, so
// live values arrive while the history loads; they're collected as usual, and when the history arrives
// it wins: its buckets replace any live ones with the same time, newer live ones stay.
class MetricsHandler {
  private request: MetricsRequest // not readonly: stop() swaps in a copy whose onChange does nothing
  private data: MetricData = {}
  private nextPoints = new Map<string, Bucket>() // per metric, the bucket being filled

  constructor(request: MetricsRequest) {
    this.request = request
  }

  get live(): boolean {
    return this.request.window.from === undefined
  }

  get metrics(): MetricName[] {
    return this.request.metrics
  }

  async start() {
    const { metrics, window } = this.request
    const history = await queryClient.fetchQuery(metricHistory(metrics, window))
    for (const metric of metrics) {
      const points = (history.series[metric] ?? []).map(([time, avg, min, max]) => ({ time: Date.parse(time), avg, min, max }))
      const newest = points.at(-1)?.time ?? -Infinity
      this.data[metric] = [...points, ...(this.data[metric] ?? []).filter((point) => point.time > newest)]
      const bucket = this.nextPoints.get(metric)
      if (bucket && bucket.time <= newest) {
        this.nextPoints.delete(metric) // the history has this bucket already
      }
    }
    this.prune(Date.parse(history.to))
    this.request.onChange({ ...this.data })
  }

  // After this, nothing reaches the page any more: an answer that is still on its way when the page
  // closes (or its settings change) is ignored
  stop() {
    this.request = { ...this.request, onChange: () => {} }
  }

  // The stream handler. An arrow function as a field, so `this` stays this object when it's passed on.
  update = (messageData: unknown) => {
    const { time, values } = LiveMessageSchema.parse(messageData)
    if (time === null) {
      return // nothing measured yet
    }
    const now = Date.parse(time)
    const { metrics, window } = this.request
    const bucketTime = Math.floor(now / window.step) * window.step
    let changed = false

    for (const metric of metrics) {
      // A value of a later bucket has arrived: the bucket being filled is complete
      let bucket = this.nextPoints.get(metric)
      if (bucket && bucketTime > bucket.time) {
        const point = { time: bucket.time, avg: bucket.sum / bucket.count, min: bucket.min, max: bucket.max }
        this.data[metric] = [...(this.data[metric] ?? []), point] // a new array, so React notices
        this.nextPoints.delete(metric)
        bucket = undefined
        changed = true
      }

      // This message's value into its bucket
      const value = values[metric]
      const newest = this.data[metric]?.at(-1)
      if (value === undefined || (newest && bucketTime <= newest.time)) {
        continue // no value, or a bucket the data has already (from the history)
      }
      if (bucket) {
        bucket.sum += value
        bucket.count++
        bucket.min = Math.min(bucket.min, value)
        bucket.max = Math.max(bucket.max, value)
      } else {
        this.nextPoints.set(metric, { time: bucketTime, sum: value, count: 1, min: value, max: value })
      }
    }

    if (changed) {
      this.prune(now)
      this.request.onChange({ ...this.data })
    }
  }

  // Drops the points that moved out of the window. One step more than the range is kept: the bucket that
  // starts before the window's left edge, so a line chart reaches the edge.
  private prune(now: number) {
    const { window, metrics } = this.request
    if (window.from !== undefined) {
      return // a fixed period: nothing moves out
    }
    for (const metric of metrics) {
      this.data[metric] = (this.data[metric] ?? []).filter((point) => point.time >= now - (window.range + window.step))
    }
  }
}

// ---- All requests of a page

// Loads the data of all requests and keeps it current: one stream with every metric the live requests
// need, then each request's history. Returns the function that stops everything, for useEffect.
//
// When the stream breaks, the browser decides: a lost connection (no network, laptop asleep, the server
// closed it) it retries by itself, and once it's back the histories load again, since the time in
// between is missing. A refusal (401: logged out; 502: the API is down) it doesn't retry: logged out
// leads to the login page, anything else calls onStopped, so the page can say that the live data stopped.
export function loadMetrics(requests: MetricsRequest[], onStopped: () => void): () => void {
  const handlers = requests.map((request) => new MetricsHandler(request))
  const startAll = () => {
    for (const handler of handlers) {
      handler.start().catch((error: unknown) => console.error('Loading metrics failed', error))
    }
  }

  const live = handlers.filter((handler) => handler.live)
  if (live.length === 0) {
    startAll()
    return () => stopAll(handlers)
  }

  const metrics = [...new Set(live.flatMap((handler) => handler.metrics))].sort()
  const close = open(
    `/api/metrics/stream?${searchParams({ metric: metrics })}`,
    live.map((handler) => ({ event: 'metrics', onMessage: handler.update })),
    startAll, // open, and again after every reconnect: (re)load the histories
    async (readyState) => {
      if (readyState === EventSource.CLOSED && (await checkLogin(queryClient))) {
        onStopped()
      }
    },
  )
  return () => {
    close()
    stopAll(handlers)
  }
}

function stopAll(handlers: MetricsHandler[]) {
  for (const handler of handlers) {
    handler.stop()
  }
}
