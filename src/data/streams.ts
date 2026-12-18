import { queryClient } from './queryClient'
import { currentUserQuery } from '../api/user'

// Live streams (Server-Sent Events, management-api docs/api.md, section 8)

export type StreamHandler = {
  event: string // the message's name, from its `event:` line
  onMessage: (data: unknown) => void // gets the message's JSON, parsed
}

// 'connecting': not open yet. 'connected': open, reported again after every reconnect; whatever was sent
// in between is lost. 'reconnecting': lost or refused, and being tried again. 'stopped': given up.
export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'stopped'

// Opens a stream and keeps it open. Each handler is called for every message with its event name; several
// handlers may listen to the same name. Returns the function that closes the stream.
//
// A lost connection (no network, laptop asleep, the server closed it) the browser retries by itself. When
// the server refuses the stream (401: logged out; 502: the API is down), the browser gives up and doesn't
// say why. Then we ask who is logged in, which waits until the server answers again: nobody leads to the
// login page, otherwise a new connection is opened.
export function openStream(
  url: string,
  handlers: StreamHandler[],
  onStatusChange: (status: ConnectionStatus) => void,
): () => void {
  let closed = false // the returned function was called: nothing may be reported or opened any more
  let refused = false // since the stream was last open
  let source = connect()

  function connect(): EventSource {
    const newSource = new EventSource(url) // sends the session cookie by itself
    newSource.addEventListener('open', () => {
      refused = false
      onStatusChange('connected')
    })
    newSource.addEventListener('error', () => {
      onStatusChange('reconnecting')
      if (newSource.readyState === EventSource.CLOSED) {
        void reconnectAfterRefusal()
      }
    })
    for (const event of new Set(handlers.map((handler) => handler.event))) {
      newSource.addEventListener(event, (message) => {
        const data: unknown = JSON.parse(message.data) // once, however many handlers want it
        handlers.filter((handler) => handler.event === event).forEach((handler) => handler.onMessage(data))
      })
    }
    return newSource
  }

  async function reconnectAfterRefusal() {
    try {
      // Refused again although the server answers: without this, it would be tried again immediately and
      // endlessly, since nothing is left to wait for
      if (refused) {
        throw new Error('The server answers, but refuses the stream')
      }
      refused = true
      const user = await queryClient.fetchQuery({ ...currentUserQuery, staleTime: 0 }) // waits until the server answers
      if (user && !closed) {
        source = connect()
      }
    } catch (error) {
      console.error('Stream stopped', url, error)
      if (!closed) {
        onStatusChange('stopped')
      }
    }
  }

  return () => {
    closed = true
    source.close()
  }
}
