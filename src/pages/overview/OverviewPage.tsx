import type { CSSProperties } from 'react'
import { Button } from '../../components/Button/Button'
import { Card } from '../../components/Card/Card'
import { Page } from '../../components/Page/Page'
import { Select } from '../../components/Select/Select'
import { looks, setAppearance, themes, useAppearance } from '../../theme/appearance'
import styles from './OverviewPage.module.css'

const statuses = [
  { name: 'OK', color: 'var(--color-ok)' },
  { name: 'Warning', color: 'var(--color-warn)' },
  { name: 'Critical', color: 'var(--color-crit)' },
  { name: 'Info', color: 'var(--color-info)' },
  { name: 'Off', color: 'var(--color-off)' },
]

// Placeholder until the widget grid exists. The appearance settings live here until the
// Preferences page does.
export function OverviewPage() {
  const appearance = useAppearance()

  return (
    <Page title="Overview">
      <p className={styles.muted}>Widgets come later. Until then: themes and looks (saved on this device).</p>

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
              {statuses.map((s) => (
                <span key={s.name} className={styles.chip} style={{ '--chip': s.color } as CSSProperties}>
                  {s.name}
                </span>
              ))}
            </div>
            <p className={styles.muted}>Muted text, like labels and timestamps · 14:02</p>
          </div>
        </Card>
      </div>
    </Page>
  )
}
