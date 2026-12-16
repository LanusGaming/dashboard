import { Button } from '../../components/Button/Button'
import { Card } from '../../components/Card/Card'
import { Page } from '../../components/Page/Page'
import { Select } from '../../components/Select/Select'
import { StatusChip, type Status } from '../../components/StatusChip/StatusChip'
import { looks, setAppearance, themes, useAppearance } from '../../theme/appearance'
import { MetricTile } from '../../widgets/MetricTile/MetricTile'
import styles from './OverviewPage.module.css'

// For the preview card: every status once
const statuses: { status: Status; label: string }[] = [
  { status: 'ok', label: 'OK' },
  { status: 'warning', label: 'Warning' },
  { status: 'critical', label: 'Critical' },
  { status: 'info', label: 'Info' },
  { status: 'off', label: 'Off' },
]

// Placeholder until the widget grid exists. The tiles try out the live data; the appearance settings
// live here until the Preferences page does.
export function OverviewPage() {
  const appearance = useAppearance()

  return (
    <Page title="Overview">
      <p className={styles.muted}>
        The widget grid comes next. Until then: a few live tiles (all through one stream), and themes and looks
        (saved on this device).
      </p>

      <div className={styles.tiles}>
        <MetricTile label="CPU" metric="host.cpu.percent" />
        <MetricTile label="Memory" metric="host.memory.used" total="host.memory.total" />
        <MetricTile label="Network in" metric="host.net.br0.rx" />
        <MetricTile label="CPU temperature" metric="host.temp.coretemp.package_id_0" />
        <MetricTile label="Jellyfin CPU" metric="container.jellyfin.cpu.percent" />
      </div>

      <div className={styles.grid}>
        <Card title="Appearance">
          <div className={styles.stack}>
            <Select label="Theme" options={themes} value={appearance.theme} onChange={(theme) => setAppearance({ theme })} />
            <Select label="Look" options={looks} value={appearance.look} onChange={(look) => setAppearance({ look })} />
          </div>
        </Card>

        <Card title="Preview">
          <div className={styles.stack}>
            <div className={styles.row}>
              <Button variant="primary">Primary</Button>
              <Button>Secondary</Button>
              <Button variant="ghost">Ghost</Button>
            </div>
            <div className={styles.row}>
              {statuses.map(({ status, label }) => (
                <StatusChip key={status} status={status}>
                  {label}
                </StatusChip>
              ))}
            </div>
            <p className={styles.muted}>Muted text, like labels and timestamps · 14:02</p>
          </div>
        </Card>
      </div>
    </Page>
  )
}
