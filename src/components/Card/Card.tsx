import type { ReactNode } from 'react'
import styles from './Card.module.css'

export type CardProps = {
  title?: string
  children: ReactNode
}

// A panel with an optional title. In the system24 look the title moves into the top border
// (see Card.module.css); the markup stays the same.
export function Card({ title, children }: CardProps) {
  return (
    <section className={styles.card} aria-label={title}>
      {title && <h2 className={styles.title}>{title}</h2>}
      <div className={styles.body}>{children}</div>
    </section>
  )
}
