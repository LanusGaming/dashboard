import { CenteredPage } from '../../components/CenteredPage/CenteredPage'
import styles from './LoadingPage.module.css'

// Shown when finding out who is logged in takes longer than a second, usually because the server is
// restarting. The page opens by itself once the server answers.
export function LoadingPage() {
  return (
    <CenteredPage>
      <p className={styles.text} role="status">
        Waiting for the server…
      </p>
    </CenteredPage>
  )
}
