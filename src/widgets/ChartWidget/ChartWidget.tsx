import type { Metrics, Point } from '../../api/metrics'
import { Card } from '../../components/Card/Card'
import { formatValue } from '../../format'
import { WidgetError } from '../WidgetError/WidgetError'
import styles from './ChartWidget.module.css'

export type ChartWidgetProps = {
  label: string
  data: Metrics | undefined // undefined until the first values arrive
  error: Error | undefined // shown together with the data, if there is some
}

// A simple line per metric (the averages), until there's a real chart library. Doesn't know or care
// whether the data is live.
export function ChartWidget({ label, data, error }: ChartWidgetProps) {
  const metrics = Object.entries(data ?? {})
  return (
    <Card title={label}>
      {metrics.length === 0 && !error && <span className={styles.muted}>Loading…</span>}
      {metrics.map(([metric, points]) => (
        <Series key={metric} metric={metric} points={points} />
      ))}
      {error && <WidgetError error={error} />}
    </Card>
  )
}

function Series({ metric, points }: { metric: string; points: Point[] }) {
  const oldest = points[0]
  const newest = points.at(-1)
  return (
    <div className={styles.series}>
      <div className={styles.header}>
        <span className={styles.metric}>{metric}</span>
        <span>{newest ? formatValue(newest.avg, undefined) : '–'}</span>
      </div>
      {oldest && newest && points.length > 1 ? <Line points={points} from={oldest.time} to={newest.time} /> : <svg className={styles.line} />}
      <span className={styles.muted}>
        {points.length} points{oldest && newest && `, ${clock(oldest.time)} to ${clock(newest.time)}`}
      </span>
    </div>
  )
}

// The averages as an SVG line, stretched to the box: oldest on the left, smallest value at the bottom
function Line({ points, from, to }: { points: Point[]; from: number; to: number }) {
  const span = to - from || 1
  const low = Math.min(...points.map((p) => p.avg))
  const high = Math.max(...points.map((p) => p.avg))
  const height = high - low || 1
  const coordinates = points.map((p) => `${((p.time - from) / span) * 100},${30 - ((p.avg - low) / height) * 30}`).join(' ')
  return (
    <svg className={styles.line} viewBox="0 0 100 30" preserveAspectRatio="none">
      <polyline points={coordinates} />
    </svg>
  )
}

function clock(time: number): string {
  return new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}
