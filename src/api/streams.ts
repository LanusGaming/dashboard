// Live streams (Server-Sent Events, management-api docs/api.md, section 8)

export type StreamHandler = {
  event: string // the message's name, from its `event:` line
  onMessage: (data: unknown) => void // gets the message's JSON, parsed
}

// Opens a stream. Each handler is called for every message with its event name; several handlers may
// listen to the same name. onOpen: the connection is (re)established. onError: the connection broke,
// with the readyState afterwards: CONNECTING means the browser reconnects by itself, CLOSED means it
// gave up (the server refused, e.g. 401 or 502). What to do about it is the caller's decision.
// Returns the function that closes the stream.
export function openStream(
  url: string,
  handlers: StreamHandler[],
  onOpen?: () => void,
  onError?: (readyState: number) => void,
): () => void {
  const source = new EventSource(url) // sends the session cookie by itself

  // One listener per event name, so each message is parsed once however many handlers want it
  const byEvent = new Map<string, StreamHandler[]>()
  for (const handler of handlers) {
    byEvent.set(handler.event, [...(byEvent.get(handler.event) ?? []), handler])
  }
  for (const [event, forEvent] of byEvent) {
    source.addEventListener(event, (message) => {
      const data: unknown = JSON.parse(message.data)
      for (const handler of forEvent) {
        handler.onMessage(data)
      }
    })
  }

  if (onOpen) {
    source.addEventListener('open', onOpen)
  }
  if (onError) {
    source.addEventListener('error', () => onError(source.readyState))
  }
  return () => source.close()
}
