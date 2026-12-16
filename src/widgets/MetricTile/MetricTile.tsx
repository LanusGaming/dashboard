import { useLiveMetric, useUnit, type MetricName } from '../../api/metrics'
import { Card } from '../../components/Card/Card'
import { formatPercent, formatValue } from '../../format'
import styles from './MetricTile.module.css'

export type MetricTileProps = {
  label: string
  metric: MetricName // e.g. 'host.cpu.percent'
  total?: MetricName // a metric that is the maximum, e.g. 'host.memory.total': shows "of …" and a bar
}

// One live number. Not a grid widget yet: that comes with the widget framework.
export function MetricTile({ label, metric, total }: MetricTileProps) {
  const value = useLiveMetric(metric)
  const max = useLiveMetric(total) // undefined without `total`
  const unit = useUnit(metric)
  const share = value !== undefined && max ? (value / max) * 100 : undefined

  return (
    <Card title={label}>
      <div className={styles.tile}>
        <span className={styles.value}>{value === undefined ? '–' : formatValue(value, unit)}</span>
        {max !== undefined && <span className={styles.of}>of {formatValue(max, unit)}</span>}
        {share !== undefined && (
          <div className={styles.bar} role="meter" aria-valuenow={share} aria-valuemin={0} aria-valuemax={100} aria-label={`${label}: ${formatPercent(share)}`}>
            <span className={styles.fill} style={{ width: `${Math.min(share, 100)}%` }} />
          </div>
        )}
      </div>
    </Card>
  )
}
