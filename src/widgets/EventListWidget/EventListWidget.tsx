import type { ServerEvent } from '../../api/events'
import { Card } from '../../components/Card/Card'
import { StatusChip } from '../../components/StatusChip/StatusChip'
import { formatTime } from '../../time'
import { SeverityChip } from '../SeverityChip'
import { WidgetError } from '../WidgetError/WidgetError'
import styles from './EventListWidget.module.css'

export type EventListWidgetProps = {
  label: string
  events: ServerEvent[] | undefined // undefined until the list is loaded
  error: Error | undefined
}

// What happened, newest first. Doesn't know or care whether the list is live.
export function EventListWidget({ label, events, error }: EventListWidgetProps) {
  return (
    <Card title={label}>
      {!events && !error && <p className={styles.muted}>Loading…</p>}
      {events?.length === 0 && <p className={styles.muted}>Nothing happened</p>}
      <ul className={styles.list}>
        {events?.map((event) => (
          <li key={event.id ?? event.time} className={styles.item}>
            <time className={styles.muted} dateTime={event.time}>
              {formatTime(Date.parse(event.time))}
            </time>
            {event.type === 'ended' ? <StatusChip status="ok">over</StatusChip> : <SeverityChip severity={event.severity} />}
            <span className={styles.message}>{event.message}</span>
          </li>
        ))}
      </ul>
      {error && <WidgetError error={error} />}
    </Card>
  )
}
