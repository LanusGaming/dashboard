import type { ReactNode } from 'react'
import { Brand } from '../Brand/Brand'
import styles from './CenteredPage.module.css'

// A page outside the app frame: the brand with the content below it, in the middle of the screen
export function CenteredPage({ children }: { children: ReactNode }) {
  return (
    <main className={styles.page}>
      <div className={styles.column}>
        <Brand size="large" />
        {children}
      </div>
    </main>
  )
}
