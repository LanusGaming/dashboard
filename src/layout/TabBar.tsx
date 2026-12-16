import { Link } from '@tanstack/react-router'
import { mainPages } from './mainPages'
import styles from './TabBar.module.css'

// The main pages at the bottom of the screen, on phones only (hidden on desktop by the CSS)
export function TabBar() {
  return (
    <nav aria-label="Main" className={styles.bar}>
      {mainPages.map((page) => (
        <Link key={page.to} to={page.to} activeOptions={{ exact: page.to === '/' }} className={styles.tab}>
          <span className={styles.icon}>
            <page.icon size={22} aria-hidden="true" />
          </span>
          <span>{page.label}</span>
        </Link>
      ))}
    </nav>
  )
}
