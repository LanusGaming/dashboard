import { useEffect, useState } from 'react'
import type { ServerEvent } from '../../api/events'
import type { Metrics } from '../../api/metrics'
import type { ServerState } from '../../api/states'
import { loadEvents, type EventsRequest, type StatesRequest } from '../../data/eventsLoader'
import { loadMetrics, type MetricsRequest } from '../../data/metricsLoader'
import type { ConnectionStatus } from '../../data/streams'
import { Button } from '../../components/Button/Button'
import { Card } from '../../components/Card/Card'
import { Page } from '../../components/Page/Page'
import { Select } from '../../components/Select/Select'
import { StatusChip, type Status } from '../../components/StatusChip/StatusChip'
import { looks, setAppearance, themes, useAppearance } from '../../theme/appearance'
import { day, hour, minute, second, week } from '../../time'
import { ChartWidget } from '../../widgets/ChartWidget/ChartWidget'
import { EventListWidget } from '../../widgets/EventListWidget/EventListWidget'
import { StateListWidget } from '../../widgets/StateListWidget/StateListWidget'
import { ValueWidget } from '../../widgets/ValueWidget/ValueWidget'
import styles from './OverviewPage.module.css'

// For the preview card: every status once
const previewStatuses: { status: Status; label: string }[] = [
  { status: 'ok', label: 'OK' },
  { status: 'warning', label: 'Warning' },
  { status: 'critical', label: 'Critical' },
  { status: 'info', label: 'Info' },
  { status: 'off', label: 'Off' },
]

// The page's widgets with their settings. Later these come from the saved layout; for now they're fixed,
// to try out every kind of window.
type Widget<Settings> = { id: string; label: string; settings: Settings }
type MetricWidget = Widget<Pick<MetricsRequest, 'metrics' | 'window'>> & { view: 'value' | 'chart' }

const eventWidgets: Widget<Pick<EventsRequest, 'filter' | 'window' | 'limit'>>[] = [
  { id: 'events', label: 'Recent events', settings: { filter: {}, window: { range: week }, limit: 8 } },
  {
    id: 'serious-events',
    label: 'Warnings and criticals',
    settings: { filter: { severity: ['warning', 'critical'] }, window: { range: 30 * day }, limit: 5 },
  },
]

const stateWidgets: Widget<Pick<StatesRequest, 'filter'>>[] = [
  { id: 'problems', label: 'Problems', settings: { filter: { severity: ['warning', 'critical'] } } },
]

const metricWidgets: MetricWidget[] = [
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

  // Every widget's data, and why it couldn't be loaded, by the widget's id. The loaders load the data and
  // keep it current; they return the function that stops it all, which useEffect calls when the page goes
  // away.
  const [metrics, setMetrics] = useState<Record<string, Metrics>>({})
  const [events, setEvents] = useState<Record<string, ServerEvent[]>>({})
  const [states, setStates] = useState<Record<string, ServerState[]>>({})
  const [errors, setErrors] = useState<Record<string, Error | undefined>>({})
  const [connections, setConnections] = useState<Record<'metrics' | 'events', ConnectionStatus>>({
    metrics: 'connecting',
    events: 'connecting',
  })
  const statuses = Object.values(connections)

  useEffect(() => {
    const onError = (id: string) => (error: Error) => setErrors((all) => ({ ...all, [id]: error }))
    const onConnectionStatusChange = (stream: 'metrics' | 'events', ids: string[]) => (status: ConnectionStatus) => {
      setConnections((all) => ({ ...all, [stream]: status }))
      if (status === 'connected') {
        // All of this stream's widgets load again now; what still fails reports it again
        setErrors((all) => ({ ...all, ...Object.fromEntries(ids.map((id) => [id, undefined])) }))
      }
    }

    const stopMetrics = loadMetrics(
      metricWidgets.map(({ id, settings }) => ({
        ...settings,
        onDataChange: (data) => setMetrics((all) => ({ ...all, [id]: data })),
        onError: onError(id),
      })),
      onConnectionStatusChange('metrics', metricWidgets.map((widget) => widget.id)),
    )
    const stopEvents = loadEvents(
      {
        events: eventWidgets.map(({ id, settings }) => ({
          ...settings,
          onDataChange: (data) => setEvents((all) => ({ ...all, [id]: data })),
          onError: onError(id),
        })),
        states: stateWidgets.map(({ id, settings }) => ({
          ...settings,
          onDataChange: (data) => setStates((all) => ({ ...all, [id]: data })),
          onError: onError(id),
        })),
      },
      onConnectionStatusChange('events', [...eventWidgets, ...stateWidgets].map((widget) => widget.id)),
    )
    return () => {
      stopMetrics()
      stopEvents()
    }
  }, [])

  return (
    <Page title="Overview">
      <p className={styles.muted}>
        The widget grid comes next. Until then: a few widgets trying out the data loading, and themes and looks
        (saved on this device).
      </p>

      {statuses.includes('reconnecting') && !statuses.includes('stopped') && (
        <div className={styles.notice} role="status">
          <span>Connection lost, reconnecting… What you see below is the last that was received.</span>
        </div>
      )}
      {statuses.includes('stopped') && (
        <div className={styles.notice} role="alert">
          <span>Live data stopped: the server isn't answering. What you see below is the last that was received.</span>
          <Button onPress={() => window.location.reload()}>Reload</Button>
        </div>
      )}

      <div className={styles.tiles}>
        {stateWidgets.map(({ id, label }) => (
          <StateListWidget key={id} label={label} states={states[id]} error={errors[id]} />
        ))}
        {eventWidgets.map(({ id, label }) => (
          <EventListWidget key={id} label={label} events={events[id]} error={errors[id]} />
        ))}
        {metricWidgets.map((widget) =>
          widget.view === 'value' ? (
            <ValueWidget key={widget.id} label={widget.label} data={metrics[widget.id]} error={errors[widget.id]} />
          ) : (
            <ChartWidget key={widget.id} label={widget.label} data={metrics[widget.id]} error={errors[widget.id]} />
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
              {previewStatuses.map(({ status, label }) => (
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
