import type { ReactNode } from 'react'
import styles from './Page.module.css'

export type PageProps = {
  title: string
  children: ReactNode
}

// The page title and the content under it, the same on every page
export function Page({ title, children }: PageProps) {
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{title}</h1>
      {children}
    </div>
  )
}
