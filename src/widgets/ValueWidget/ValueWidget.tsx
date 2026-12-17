import type { MetricData, Point } from '../../api/metrics'
import { Card } from '../../components/Card/Card'
import { formatValue } from '../../format'
import styles from './ValueWidget.module.css'

export type ValueWidgetProps = {
  label: string
  data: MetricData | undefined // undefined until the first values arrive
}

// The newest value of each metric. Doesn't know or care whether the data is live.
// The newest value, formatted; – when there is none
function last(points: Point[]): string {
  const newest = points.at(-1)
  return newest ? formatValue(newest.avg, undefined) : '–'
}

export function ValueWidget({ label, data }: ValueWidgetProps) {
  const metrics = Object.entries(data ?? {})
  return (
    <Card title={label}>
      {metrics.length === 0 && <span className={styles.value}>–</span>}
      {metrics.map(([metric, points]) => (
        <div key={metric} className={styles.row}>
          <span className={styles.value}>{last(points)}</span>
          {metrics.length > 1 && <span className={styles.metric}>{metric}</span>}
        </div>
      ))}
    </Card>
  )
}
