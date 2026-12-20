import { eventListQuery, eventsStreamUrl, ServerEventSchema, type ServerEvent } from '../api/events'
import { activeStatesQuery, type EventFilter, type ServerState } from '../api/states'
import type { TimeWindow } from '../time'
import { queryClient } from './queryClient'
import { openStream, type ConnectionStatus } from './streams'

// Loads what event widgets show: the stored list first, then kept current by the live stream

// ---- Requests

type Callbacks<Item> = {
  onDataChange: (items: Item[]) => void // newest first
  onError: (error: Error) => void // the list couldn't be loaded, or a live message made no sense
}

// What happened: the newest events of a period
export type EventsRequest = Callbacks<ServerEvent> & { filter: EventFilter; window: TimeWindow; limit: number }

// What is going on right now: all active states
export type StatesRequest = Callbacks<ServerState> & { filter: EventFilter }

// ---- One request

// Keeps one list current. The kinds of lists only differ in how they're loaded, and in what an event
// changes. The stream opens first; events that arrive while the list is loading are applied to it once
// it's there. Applying an event twice changes nothing, so it doesn't matter if the list has it already.
abstract class ListHandler<Item> {
  protected items: Item[] = []
  private callbacks: Callbacks<Item>
  private received: ServerEvent[] | undefined // while the list is loading: the events since then

  constructor(callbacks: Callbacks<Item>) {
    this.callbacks = callbacks
  }

  abstract readonly live: boolean
  protected abstract load(): Promise<Item[]>
  protected abstract apply(event: ServerEvent): boolean // returns whether it changed the list

  // Called again after a reconnect; the list so far stays until the new one is there
  async start() {
    const received: ServerEvent[] = []
    this.received = received
    try {
      this.items = await this.load()
      received.forEach((event) => this.apply(event))
      this.callbacks.onDataChange(this.items)
    } catch (error) {
      this.fail(error)
    } finally {
      if (this.received === received) {
        this.received = undefined // unless it was started again meanwhile
      }
    }
  }

  // After this, nothing reaches the page any more
  stop() {
    this.callbacks = { onDataChange: () => {}, onError: () => {} }
  }

  // The stream handler
  update = (messageData: unknown) => {
    const message = ServerEventSchema.safeParse(messageData)
    if (!message.success) {
      this.fail(message.error)
      return
    }
    this.received?.push(message.data)
    if (this.apply(message.data)) {
      this.callbacks.onDataChange(this.items)
    }
  }

  private fail(error: unknown) {
    console.error('Event list failed', error)
    this.callbacks.onError(error instanceof Error ? error : new Error(String(error)))
  }
}

class EventsHandler extends ListHandler<ServerEvent> {
  private readonly request: EventsRequest

  constructor(request: EventsRequest) {
    super(request)
    this.request = request
  }

  get live(): boolean {
    return this.request.window.from === undefined
  }

  protected load() {
    const { filter, window, limit } = this.request
    return queryClient.fetchQuery(eventListQuery(filter, window, limit))
  }

  protected apply(event: ServerEvent): boolean {
    const { filter, window, limit } = this.request
    // Events that aren't stored would be gone after a reload
    if (event.id === null || !matches(filter, event) || this.items.some((item) => item.id === event.id)) {
      return false
    }
    const oldest = Date.parse(event.time) - (window.range ?? Infinity)
    this.items = [event, ...this.items]
      .filter((item) => Date.parse(item.time) >= oldest)
      .sort((a, b) => Date.parse(b.time) - Date.parse(a.time) || (b.id ?? 0) - (a.id ?? 0))
      .slice(0, limit)
    return true
  }
}

class StatesHandler extends ListHandler<ServerState> {
  readonly live = true
  private readonly filter: EventFilter

  constructor(request: StatesRequest) {
    super(request)
    this.filter = request.filter
  }

  protected load() {
    return queryClient.fetchQuery(activeStatesQuery(this.filter))
  }

  protected apply(event: ServerEvent): boolean {
    const { stateId, type, time, message, data } = event
    if (stateId === null || !matches(this.filter, event)) {
      return false
    }
    const known = this.items.find((state) => state.id === stateId)
    const others = this.items.filter((state) => state.id !== stateId)
    if (type === 'ended') {
      this.items = others
      return known !== undefined
    }
    if (known && Date.parse(time) <= Date.parse(known.lastTime)) {
      return false // the loaded state includes this event already
    }
    const { source, event: name, key, severity } = event
    const state = known ?? { id: stateId, source, event: name, key, severity, startedAt: time, endedAt: null, count: 0 }
    this.items = [{ ...state, count: state.count + 1, lastTime: time, lastMessage: message, lastData: data }, ...others].sort(
      (a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt) || b.id - a.id,
    )
    return true
  }
}

// ---- Filtering (the stream sends everything, so this follows the API's rules, see EventFilter)

function matches(filter: EventFilter, event: ServerEvent): boolean {
  return (
    matchesAny(filter.source, event.source) &&
    matchesAny(filter.event, event.event) &&
    matchesAny(filter.key, event.key) &&
    matchesSeverity(filter.severity, event.severity)
  )
}

function matchesSeverity(wanted: EventFilter['severity'], severity: ServerEvent['severity']): boolean {
  if (!wanted || wanted.length === 0) {
    return severity !== null
  }
  return wanted.includes('*') || wanted.includes(severity ?? 'none')
}

function matchesAny(patterns: string[] | undefined, value: string | null): boolean {
  if (!patterns || patterns.length === 0) {
    return true
  }
  return value !== null && patterns.some((pattern) => toRegExp(pattern).test(value))
}

function toRegExp(pattern: string): RegExp {
  const parts = pattern.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
  return new RegExp(`^${parts.join('.*')}$`, 's')
}

// ---- All requests of a page

// Loads the lists of all requests and keeps them current with one stream. Returns the function that stops
// everything, for useEffect. onConnectionStatusChange works as in loadMetrics.
export function loadEvents(
  requests: { events: EventsRequest[]; states: StatesRequest[] },
  onConnectionStatusChange: (status: ConnectionStatus) => void,
): () => void {
  const handlers = [
    ...requests.events.map((request) => new EventsHandler(request)),
    ...requests.states.map((request) => new StatesHandler(request)),
  ]
  const startHandlers = () => handlers.forEach((handler) => void handler.start()) // start() reports its own errors
  const stopHandlers = () => handlers.forEach((handler) => handler.stop())

  const liveHandlers = handlers.filter((handler) => handler.live)
  if (liveHandlers.length === 0) {
    startHandlers()
    return stopHandlers
  }

  const closeStream = openStream(
    eventsStreamUrl,
    liveHandlers.map((handler) => ({ event: 'event', onMessage: handler.update })),
    (status) => {
      onConnectionStatusChange(status)
      if (status === 'connected') {
        startHandlers()
      }
    },
  )
  return () => {
    closeStream()
    stopHandlers()
  }
}
