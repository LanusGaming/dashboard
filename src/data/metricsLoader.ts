import { metricHistoryQuery, metricsStreamUrl, MetricsSchema, type MetricName, type Metrics, type MetricWindow, type Point } from '../api/metrics'
import { queryClient } from './queryClient'
import { openStream, type ConnectionStatus } from './streams'

// Loads what metric widgets show: the history first, then kept current by the live stream

// ---- Requests

// One widget's request: which metrics, which time, and what to call with the data whenever it changes.
// onError is only about this request: its history couldn't be loaded, or a live message made no sense.
// What happens to the connection all requests share is reported by loadMetrics.
export type MetricsRequest = {
  metrics: MetricName[]
  window: MetricWindow
  onDataChange: (data: Metrics) => void
  onError: (error: Error) => void
}

// ---- One request

// The values of one metric in the bucket being filled
type Bucket = { time: number; sum: number; count: number; min: number; max: number }

// Loads one request's history and keeps its data current from the stream. The stream opens first, so
// live values arrive while the history loads; they're collected as usual, and when the history arrives
// it wins: its buckets replace any live ones with the same time, newer live ones stay.
class MetricsHandler {
  private request: MetricsRequest // not readonly: stop() swaps in a copy whose callbacks do nothing
  private data: Metrics = {}
  private buckets = new Map<string, Bucket>() // per metric, the bucket being filled

  constructor(request: MetricsRequest) {
    this.request = request
  }

  get live(): boolean {
    return this.request.window.from === undefined
  }

  get metrics(): MetricName[] {
    return this.request.metrics
  }

  // Loads the history. Called again after a reconnect; the data so far stays until the new one is there.
  async start() {
    try {
      await this.loadHistory()
    } catch (error) {
      this.fail(error)
    }
  }

  private async loadHistory() {
    const { metrics, window } = this.request
    const history = await queryClient.fetchQuery(metricHistoryQuery(metrics, window))
    for (const metric of metrics) {
      const points = history[metric] ?? []
      const newest = points.at(-1)?.time ?? -Infinity
      this.data[metric] = [...points, ...(this.data[metric] ?? []).filter((point) => point.time > newest)]
      const bucket = this.buckets.get(metric)
      if (bucket && bucket.time <= newest) {
        this.buckets.delete(metric) // the history has this bucket already
      }
    }
    this.prune()
    this.request.onDataChange({ ...this.data })
  }

  // After this, nothing reaches the page any more: an answer that is still on its way when the page
  // closes (or its settings change) is ignored
  stop() {
    this.request = { ...this.request, onDataChange: () => {}, onError: () => {} }
  }

  // The stream handler. An arrow function as a field, so `this` stays this object when it's passed on.
  // It's called by the browser, so an error thrown in here would reach nobody: it's reported instead.
  update = (messageData: unknown) => {
    const message = MetricsSchema.safeParse(messageData)
    if (!message.success) {
      this.fail(message.error)
      return
    }

    let changed = false
    for (const metric of this.request.metrics) {
      for (const point of message.data[metric] ?? []) {
        changed = this.add(metric, point) || changed
      }
    }
    if (changed) {
      this.prune()
      this.request.onDataChange({ ...this.data })
    }
  }

  // Adds a live point to its bucket. Returns whether that completed the bucket before it, which changes
  // the data.
  private add(metric: MetricName, point: Point): boolean {
    const { step } = this.request.window
    const bucketTime = Math.floor(point.time / step) * step
    let bucket = this.buckets.get(metric)
    let completed = false
    if (bucket && bucketTime > bucket.time) {
      const { time, sum, count, min, max } = bucket
      this.data[metric] = [...(this.data[metric] ?? []), { time, avg: sum / count, min, max }] // a new array, so React notices
      bucket = undefined
      completed = true
    }

    const newest = this.data[metric]?.at(-1)
    if (newest && bucketTime <= newest.time) {
      return completed // a bucket the data has already (from the history)
    }
    bucket ??= { time: bucketTime, sum: 0, count: 0, min: Infinity, max: -Infinity }
    bucket.sum += point.avg
    bucket.count++
    bucket.min = Math.min(bucket.min, point.min)
    bucket.max = Math.max(bucket.max, point.max)
    this.buckets.set(metric, bucket)
    return completed
  }

  private fail(error: unknown) {
    console.error('Metrics request failed', this.request.metrics, error)
    this.request.onError(error instanceof Error ? error : new Error(String(error)))
  }

  // Drops the points that moved out of the window, measured from the newest complete bucket. The one at the
  // window's left edge is kept, so a line chart reaches it.
  private prune() {
    const { range } = this.request.window
    if (range === undefined) {
      return // a fixed period: nothing moves out
    }
    const newest = Math.max(...Object.values(this.data).map((points) => points.at(-1)?.time ?? -Infinity))
    for (const metric of this.request.metrics) {
      this.data[metric] = (this.data[metric] ?? []).filter((point) => point.time >= newest - range)
    }
  }
}

// ---- All requests of a page

// Loads the data of all requests and keeps it current: one stream with every metric the live requests
// need, then each request's history. Returns the function that stops everything, for useEffect.
//
// onConnectionStatusChange reports the shared stream, once for all requests (see openStream). Whenever it
// opens, the histories load: also after a reconnect, since the time in between is missing. Without live
// requests there is no stream, and it's never called.
export function loadMetrics(
  requests: MetricsRequest[],
  onConnectionStatusChange: (status: ConnectionStatus) => void,
): () => void {
  const handlers = requests.map((request) => new MetricsHandler(request))
  const startHandlers = () => handlers.forEach((handler) => void handler.start()) // start() reports its own errors
  const stopHandlers = () => handlers.forEach((handler) => handler.stop())

  const liveHandlers = handlers.filter((handler) => handler.live)
  if (liveHandlers.length === 0) {
    startHandlers()
    return stopHandlers
  }

  const metrics = [...new Set(liveHandlers.flatMap((handler) => handler.metrics))].sort()
  const closeStream = openStream(
    metricsStreamUrl(metrics),
    liveHandlers.map((handler) => ({ event: 'metrics', onMessage: handler.update })),
    (status) => {
      onConnectionStatusChange(status)
      if (status === 'connected') {
        startHandlers()
      }
    },
  )
  return () => {
    closeStream()
    stopHandlers()
  }
}
