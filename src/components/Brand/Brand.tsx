import { Logo } from '../Logo/Logo'
import styles from './Brand.module.css'

// The logo with the app's name: small in the top bar, large above a card on a page of its own
export function Brand({ size = 'small' }: { size?: 'small' | 'large' }) {
  return (
    <span className={`${styles.brand} ${styles[size]}`}>
      <Logo size={size === 'large' ? 22 : 20} />
      <span>Dashboard</span>
    </span>
  )
}
