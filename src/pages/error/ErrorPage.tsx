import { useRouter } from '@tanstack/react-router'
import { ApiError } from '../../api/client'
import { Button } from '../../components/Button/Button'
import { Card } from '../../components/Card/Card'
import { Logo } from '../../components/Logo/Logo'
import styles from './ErrorPage.module.css'

// Shown when a page can't open, e.g. because the server can't be reached to check the login
export function ErrorPage({ error }: { error: unknown }) {
  const router = useRouter()
  const message = error instanceof ApiError ? error.message : 'Something went wrong'

  return (
    <main className={styles.page}>
      <div className={styles.column}>
        <div className={styles.brand}>
          <Logo size={22} />
          <span>Dashboard</span>
        </div>
        <Card title="Can't open this page">
          <div className={styles.body}>
            <p role="alert">{message}</p>
            <Button variant="primary" onPress={() => void router.invalidate()}>
              <span>Try again</span>
            </Button>
          </div>
        </Card>
      </div>
    </main>
  )
}
