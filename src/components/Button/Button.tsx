import { Button as AriaButton, type ButtonProps as AriaButtonProps } from 'react-aria-components'
import styles from './Button.module.css'

export type ButtonProps = Omit<AriaButtonProps, 'className' | 'style'> & {
  variant?: 'primary' | 'secondary' | 'ghost'
}

// React Aria handles the behavior (press on mouse/touch/keyboard, focus ring only for keyboard,
// disabled and pending states); the module CSS handles the look.
export function Button({ variant = 'secondary', ...props }: ButtonProps) {
  return <AriaButton {...props} className={`${styles.button} ${styles[variant]}`} />
}
