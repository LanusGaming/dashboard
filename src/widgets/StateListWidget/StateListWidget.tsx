import type { ServerState } from '../../api/states'
import { Card } from '../../components/Card/Card'
import { StatusChip } from '../../components/StatusChip/StatusChip'
import { formatTime } from '../../time'
import { SeverityChip } from '../SeverityChip'
import { WidgetError } from '../WidgetError/WidgetError'
import styles from '../EventListWidget/EventListWidget.module.css'

export type StateListWidgetProps = {
  label: string
  states: ServerState[] | undefined // undefined until the list is loaded
  error: Error | undefined
}

// What is going on right now, newest first
export function StateListWidget({ label, states, error }: StateListWidgetProps) {
  return (
    <Card title={label}>
      {!states && !error && <p className={styles.muted}>Loading…</p>}
      {states?.length === 0 && <StatusChip status="ok">None</StatusChip>}
      <ul className={styles.list}>
        {states?.map((state) => (
          <li key={state.id} className={styles.item}>
            <time className={styles.muted} dateTime={state.startedAt}>
              since {formatTime(Date.parse(state.startedAt))}
            </time>
            <SeverityChip severity={state.severity} />
            {state.count > 1 && <span className={styles.muted}>{state.count}×</span>}
            <span className={styles.message}>{state.lastMessage}</span>
          </li>
        ))}
      </ul>
      {error && <WidgetError error={error} />}
    </Card>
  )
}
