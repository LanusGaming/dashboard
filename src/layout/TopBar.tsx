import { Link } from '@tanstack/react-router'
import { Logo } from '../components/Logo/Logo'
import { AccountMenu } from './AccountMenu'
import { mainPages } from './mainPages'
import styles from './TopBar.module.css'

// Logo, the main pages (desktop only; phones have the tab bar) and the account menu
export function TopBar() {
  return (
    <header className={styles.bar}>
      <Link to="/" className={styles.brand}>
        <Logo />
        <span>Dashboard</span>
      </Link>

      <nav aria-label="Main" className={styles.nav}>
        {mainPages.map((page) => (
          // The Link marks itself with aria-current="page" when its page is open (exact: "/" would
          // otherwise count as open on every page)
          <Link key={page.to} to={page.to} activeOptions={{ exact: page.to === '/' }} className={styles.link}>
            <page.icon size={16} aria-hidden="true" />
            <span>{page.label}</span>
          </Link>
        ))}
      </nav>

      <div className={styles.end}>
        <AccountMenu />
      </div>
    </header>
  )
}
