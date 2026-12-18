import { ApiError } from '../../api/client'
import styles from './WidgetError.module.css'

// Why a widget's data couldn't be loaded. ApiError messages are written for the user; anything else
// (e.g. an answer in an unexpected format) gets a general sentence, the details are in the console.
export function WidgetError({ error }: { error: Error }) {
  const reason = error instanceof ApiError ? error.message : 'The server sent something unexpected'
  return (
    <p className={styles.error} role="alert">
      Couldn't load this: {reason}
    </p>
  )
}
