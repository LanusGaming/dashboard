import { useEffect, useState } from 'react'
import type { Metrics } from '../../api/metrics'
import { loadMetrics, type MetricsRequest } from '../../data/metricsLoader'
import type { ConnectionStatus } from '../../data/streams'
import { Button } from '../../components/Button/Button'
import { Card } from '../../components/Card/Card'
import { Page } from '../../components/Page/Page'
import { Select } from '../../components/Select/Select'
import { StatusChip, type Status } from '../../components/StatusChip/StatusChip'
import { looks, setAppearance, themes, useAppearance } from '../../theme/appearance'
import { hour, minute, second } from '../../time'
import { ChartWidget } from '../../widgets/ChartWidget/ChartWidget'
import { ValueWidget } from '../../widgets/ValueWidget/ValueWidget'
import styles from './OverviewPage.module.css'

// For the preview card: every status once
const statuses: { status: Status; label: string }[] = [
  { status: 'ok', label: 'OK' },
  { status: 'warning', label: 'Warning' },
  { status: 'critical', label: 'Critical' },
  { status: 'info', label: 'Info' },
  { status: 'off', label: 'Off' },
]

// The page's widgets with their settings. Later these come from the saved layout; for now they're fixed,
// to try out every kind of window.
type Widget = {
  id: string
  label: string
  view: 'value' | 'chart'
  settings: Pick<MetricsRequest, 'metrics' | 'window'> // what gets saved
}

const widgets: Widget[] = [
  {
    id: 'cpu',
    label: 'CPU',
    view: 'value',
    settings: { metrics: ['host.cpu.percent'], window: { range: second, step: second } },
  },
  {
    id: 'memory',
    label: 'Memory',
    view: 'value',
    settings: { metrics: ['host.memory.used', 'host.memory.total'], window: { range: second, step: second } },
  },
  {
    id: 'network-max',
    label: 'Network, highest per minute',
    view: 'value',
    settings: { metrics: ['host.net.br0.rx'], window: { range: minute, step: minute } },
  },
  {
    id: 'cpu-10m',
    label: 'CPU, last 10 minutes',
    view: 'chart',
    settings: { metrics: ['host.cpu.percent'], window: { range: 10 * minute, step: 10 * second } },
  },
  {
    id: 'network-1h',
    label: 'Network, last hour',
    view: 'chart',
    settings: { metrics: ['host.net.br0.rx', 'host.net.br0.tx'], window: { range: hour, step: minute } },
  },
  {
    id: 'jellyfin-yesterday',
    label: 'Jellyfin CPU, yesterday 07:00–13:00',
    view: 'chart',
    settings: {
      metrics: ['container.jellyfin.cpu.percent'],
      window: { from: Date.parse('2026-12-16T06:00:00Z'), to: Date.parse('2026-12-16T12:00:00Z'), step: 15 * minute },
    },
  },
]

// Placeholder until the widget grid exists. The widgets try out the data loading; the appearance
// settings live here until the Preferences page does.
export function OverviewPage() {
  const appearance = useAppearance()

  // Every widget's data, and why it couldn't be loaded, by the widget's id. loadMetrics loads the data and
  // keeps it current; it returns the function that stops it all, which useEffect calls when the page goes
  // away.
  const [data, setData] = useState<Record<string, Metrics>>({})
  const [errors, setErrors] = useState<Record<string, Error>>({})
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connecting')
  useEffect(() => {
    const requests = widgets.map((widget) => ({
      ...widget.settings,
      onDataChange: (widgetData: Metrics) => setData((all) => ({ ...all, [widget.id]: widgetData })),
      onError: (error: Error) => setErrors((all) => ({ ...all, [widget.id]: error })),
    }))
    return loadMetrics(requests, (status) => {
      setConnectionStatus(status)
      if (status === 'connected') {
        setErrors({}) // everything is loaded again now; what still fails reports it again
      }
    })
  }, [])

  return (
    <Page title="Overview">
      <p className={styles.muted}>
        The widget grid comes next. Until then: a few widgets trying out the data loading, and themes and looks
        (saved on this device).
      </p>

      {connectionStatus === 'reconnecting' && (
        <div className={styles.notice} role="status">
          <span>Connection lost, reconnecting… The numbers below are the last ones received.</span>
        </div>
      )}
      {connectionStatus === 'stopped' && (
        <div className={styles.notice} role="alert">
          <span>Live data stopped: the server isn't answering. The numbers below are the last ones received.</span>
          <Button onPress={() => window.location.reload()}>Reload</Button>
        </div>
      )}

      <div className={styles.tiles}>
        {widgets.map((widget) =>
          widget.view === 'value' ? (
            <ValueWidget key={widget.id} label={widget.label} data={data[widget.id]} error={errors[widget.id]} />
          ) : (
            <ChartWidget key={widget.id} label={widget.label} data={data[widget.id]} error={errors[widget.id]} />
          ),
        )}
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
