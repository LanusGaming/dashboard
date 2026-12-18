import type { Metrics, Point } from '../../api/metrics'
import { Card } from '../../components/Card/Card'
import { formatValue } from '../../format'
import { WidgetError } from '../WidgetError/WidgetError'
import styles from './ValueWidget.module.css'

export type ValueWidgetProps = {
  label: string
  data: Metrics | undefined // undefined until the first values arrive
  error: Error | undefined // shown together with the data, if there is some
}

// The newest value, formatted; – when there is none
function last(points: Point[]): string {
  const newest = points.at(-1)
  return newest ? formatValue(newest.avg, undefined) : '–'
}

// The newest value of each metric. Doesn't know or care whether the data is live.
export function ValueWidget({ label, data, error }: ValueWidgetProps) {
  const metrics = Object.entries(data ?? {})
  return (
    <Card title={label}>
      {metrics.length === 0 && !error && <span className={styles.value}>–</span>}
      {metrics.map(([metric, points]) => (
        <div key={metric} className={styles.row}>
          <span className={styles.value}>{last(points)}</span>
          {metrics.length > 1 && <span className={styles.metric}>{metric}</span>}
        </div>
      ))}
      {error && <WidgetError error={error} />}
    </Card>
  )
}
