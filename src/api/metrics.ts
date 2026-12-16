import { queryOptions, skipToken, useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { z } from 'zod'
import { queryClient } from './queryClient'
import { request, searchParams } from './client'
import { keepOpen } from './streams'

// /api/metrics: every number about the host and the containers (management-api docs/api.md, section 5)

// ---- Names

// A full metric name. The parts that depend on the machine (disks, interfaces, sensors, containers)
// are free text; the rest is checked at build time, so 'host.cpu.precent' doesn't compile.
type HostMetric =
  | 'cpu.percent'
  | 'cpu.iowait'
  | 'load.1'
  | 'memory.used'
  | 'memory.total'
  | `net.${string}.${'rx' | 'tx'}`
  | `disk.${string}.${'read' | 'write' | 'busy'}`
  | `temp.${string}.${string}`
  | `fan.${string}.${string}`
  | `power.${string}`
type ContainerMetric = 'cpu.percent' | 'memory.used' | 'net.rx' | 'net.tx' | 'file.read' | 'file.write'

export type MetricName = `host.${HostMetric}` | `container.${string}.${ContainerMetric}`

// A name or a pattern, * standing for any characters: 'container.*.cpu.percent'
export type MetricPattern = MetricName | `${string}*${string}`

// ---- What exists, and units

const UnitSchema = z.enum(['percent', 'bytes', 'bytesPerSecond', 'celsius', 'rpm', 'watts', 'number'])
export type Unit = z.infer<typeof UnitSchema>

const AvailableSchema = z.object({ items: z.array(z.object({ metric: z.string(), unit: UnitSchema })) })

// Every series that exists now, by name, with its unit. Changes rarely: kept for 5 minutes, and reloaded
// when a container is created or removed (events.ts).
export const availableMetrics = queryOptions({
  queryKey: ['metrics', 'available'],
  queryFn: async () => {
    const { items } = await request('/api/metrics/available', AvailableSchema)
    return new Map(items.map((item) => [item.metric, item.unit]))
  },
  staleTime: 5 * 60_000,
})

// The unit of one metric; undefined while the list loads
export function useUnit(metric: MetricName | undefined): Unit | undefined {
  return useQuery({ ...availableMetrics, select: (units) => (metric ? units.get(metric) : undefined) }).data
}

// ---- History

const PointSchema = z.tuple([z.string(), z.number(), z.number(), z.number()]) // time, average, min, max

const HistorySchema = z.object({
  from: z.string(),
  to: z.string(),
  step: z.string(), // the bucket width actually used, e.g. "1m"
  series: z.array(z.object({ metric: z.string(), unit: UnitSchema, points: z.array(PointSchema) })),
})
export type MetricHistory = z.infer<typeof HistorySchema>

export type HistoryQuery = {
  metrics: MetricPattern[]
  range?: string // default 1h
  step?: string // default: the finest available
}

export function metricHistory({ metrics, range, step }: HistoryQuery) {
  return queryOptions({
    queryKey: ['metrics', 'history', { metrics, range, step }],
    queryFn: () => request(`/api/metrics?${searchParams({ metric: metrics, range, step })}`, HistorySchema),
  })
}

// ---- Live values

const LiveSchema = z.object({ time: z.string(), values: z.record(z.string(), z.number()) })
type Live = z.infer<typeof LiveSchema>

// The newest values, by name. Never fetched (skipToken): only the stream below fills it.
const liveMetrics = queryOptions<Live>({ queryKey: ['metrics', 'live'], queryFn: skipToken, staleTime: Infinity })

// The names the components on screen want, with how many want each. The stream carries exactly these.
const wanted = new Map<string, number>()
let streamQuery = '' // what the open stream asks for
let closeStream: (() => void) | undefined
let pending: ReturnType<typeof setTimeout> | undefined

// After a change, wait a moment (a page of widgets mounting is one change), then reopen the stream if
// the set of names differs
function updateStream() {
  clearTimeout(pending)
  pending = setTimeout(() => {
    const query = searchParams({ metric: [...wanted.keys()].sort() })
    if (query === streamQuery) return
    closeStream?.()
    closeStream = undefined
    streamQuery = query
    if (wanted.size > 0) {
      closeStream = keepOpen(`/api/metrics/stream?${query}`, 'metrics', (data) => {
        queryClient.setQueryData(liveMetrics.queryKey, LiveSchema.parse(data))
      })
    }
  }, 50)
}

// The current value of one metric, e.g. useLiveMetric('host.cpu.percent'); undefined until the first
// message, or when no metric is given
export function useLiveMetric(metric: MetricName | undefined): number | undefined {
  useEffect(() => {
    if (!metric) return
    wanted.set(metric, (wanted.get(metric) ?? 0) + 1)
    updateStream()
    return () => {
      const count = (wanted.get(metric) ?? 1) - 1
      if (count > 0) wanted.set(metric, count)
      else wanted.delete(metric)
      updateStream()
    }
  }, [metric])
  return useQuery({ ...liveMetrics, select: (live) => (metric ? live.values[metric] : undefined) }).data
}
