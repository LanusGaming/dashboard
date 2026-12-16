import { queryClient } from './queryClient'
import { currentUser, endSession } from './user'

// Live streams (Server-Sent Events, management-api docs/api.md, section 8). The streams themselves are
// in the topic files (metrics.ts, events.ts); this is what they share.

// Opens a stream and keeps it open until the returned function is called. `onMessage` gets each message
// of the given event name, parsed from JSON; `onReopen` runs when the connection comes back after it was
// lost, since nothing sent meanwhile is replayed.
export function keepOpen(url: string, event: string, onMessage: (data: unknown) => void, onReopen?: () => void): () => void {
  let source: EventSource
  let opened = false // has been open before: the next open is a reopen
  let retry: ReturnType<typeof setTimeout> | undefined
  let closed = false

  function open() {
    source = new EventSource(url) // sends the session cookie by itself
    source.onopen = () => {
      if (opened) onReopen?.()
      opened = true
    }
    source.addEventListener(event, (message) => onMessage(JSON.parse(message.data)))
    // After a network error the browser reconnects by itself. After a refusal (401: logged out; 502:
    // the API is restarting) it gives up, so we check the login and try again.
    source.onerror = () => {
      if (source.readyState === EventSource.CLOSED && !closed) {
        retry = setTimeout(() => void reopenIfLoggedIn(), 5_000)
      }
    }
  }

  async function reopenIfLoggedIn() {
    const user = await queryClient.fetchQuery({ ...currentUser, staleTime: 0 }).catch(() => undefined)
    if (user === null) {
      endSession(queryClient) // the login page shows; whoever opened the stream closes it on unmount
    } else if (!closed) {
      open() // logged in, or the server can't be reached yet: try again
    }
  }

  open()
  return () => {
    closed = true
    clearTimeout(retry)
    source.close()
  }
}
