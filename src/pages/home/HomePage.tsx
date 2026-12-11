import { useRouter } from '@tanstack/react-router'
import type { CSSProperties } from 'react'
import { session, useSession } from '../../auth/session'
import { Button } from '../../components/Button/Button'
import { Card } from '../../components/Card/Card'
import { Logo } from '../../components/Logo/Logo'
import { Select } from '../../components/Select/Select'
import { looks, setAppearance, themes, useAppearance } from '../../theme/appearance'
import styles from './HomePage.module.css'

const statuses = [
  { name: 'OK', color: 'var(--color-ok)' },
  { name: 'Warning', color: 'var(--color-warn)' },
  { name: 'Critical', color: 'var(--color-crit)' },
  { name: 'Info', color: 'var(--color-info)' },
  { name: 'Off', color: 'var(--color-off)' },
]

// Placeholder behind the login until the real pages exist: shows who is logged in and lets you
// try the themes and looks.
export function HomePage() {
  const state = useSession()
  const appearance = useAppearance()
  const router = useRouter()

  async function logout() {
    await session.logout()
    await router.navigate({ to: '/login' })
  }

  return (
    <div className={styles.page}>
      <header className={styles.bar}>
        <div className={styles.brand}>
          <Logo />
          <span>Dashboard</span>
        </div>
        <div className={styles.account}>
          <span className={styles.user}>{state.status === 'authenticated' ? state.user.name : ''}</span>
          <Button variant="ghost" onPress={logout}>
            Log out
          </Button>
        </div>
      </header>

      <main className={styles.main}>
        <h1 className={styles.title}>Foundation</h1>
        <p className={styles.lead}>The real pages come next. Meanwhile: try the themes and looks (saved on this device).</p>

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
      </main>
    </div>
  )
}
