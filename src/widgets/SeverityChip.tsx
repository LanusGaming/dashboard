import type { Severity } from '../api/states'
import { StatusChip, type Status } from '../components/StatusChip/StatusChip'

const statuses: Record<Severity, Status> = { critical: 'critical', warning: 'warning', info: 'info', debug: 'off' }

// An event's or state's severity; without one, nothing is shown
export function SeverityChip({ severity }: { severity: Severity | null }) {
  return severity && <StatusChip status={statuses[severity]}>{severity}</StatusChip>
}
