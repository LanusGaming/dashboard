import type { ReactNode } from 'react'
import styles from './StatusChip.module.css'

// The statuses the whole UI colors things by. Each has its color token in the themes
// (--color-ok, --color-info, --color-warn, --color-crit, --color-off).
export type Status = 'ok' | 'info' | 'warning' | 'critical' | 'off'

export type StatusChipProps = {
  status: Status
  children: ReactNode
}

// A small colored label, e.g. "Running" in green or "Critical" in red
export function StatusChip({ status, children }: StatusChipProps) {
  return <span className={`${styles.chip} ${styles[status]}`}>{children}</span>
}
