import { Outlet } from '@tanstack/react-router'
import { useEventStream } from '../data/eventUpdates'
import styles from './AppLayout.module.css'
import { TabBar } from './TabBar'
import { TopBar } from './TopBar'

// The frame around every page behind the login: top bar, the page itself, and on phones the tab
// bar. Which bar shows where is decided in CSS, so nothing here knows the screen size.
export function AppLayout() {
  useEventStream() // open while logged in: keeps container, event and problem lists current

  return (
    <div className={styles.frame}>
      <TopBar />
      <main className={styles.content}>
        <Outlet />
      </main>
      <TabBar />
    </div>
  )
}
