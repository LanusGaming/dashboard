import { queryOptions } from '@tanstack/react-query'
import { useEffect } from 'react'
import { z } from 'zod'
import { request, searchParams } from './client'
import { containerListQuery } from './containers'
import { queryClient } from './queryClient'
import { SeveritySchema, StateSchema, type ProblemFilter } from './states'
import { openStream } from './streams'
import { checkLogin } from './user'

// /api/events: things that happened (management-api docs/api.md, section 6)

export const EventSchema = z.object({
  id: z.number().nullable().optional(), // only stored events have one
  source: z.string(), // <type>.<name>: plugin.docker, docker.docker, …
  event: z.string(),
  key: z.string().nullable(),
  time: z.string(),
  severity: SeveritySchema.nullable(),
  message: z.string().nullable(),
  data: z.record(z.string(), z.unknown()),
  state: StateSchema.nullable(), // the problem it opened, repeated or ended
})
export type Event = z.infer<typeof EventSchema>

const EventPageSchema = z.object({ items: z.array(EventSchema), next: z.string().optional() })

// Like a problem filter, plus `state`: true = only events linked to a problem, false = only others
export type EventFilter = ProblemFilter & { state?: boolean }

export type EventQuery = EventFilter & {
  range?: string // default 24h
  limit?: number
}

// The newest stored events matching the filter (one page; older pages come with `next` later)
export function recentEventsQuery({ range, limit = 20, ...filter }: EventQuery = {}) {
  return queryOptions({
    queryKey: ['events', { ...filter, range, limit }],
    queryFn: async () => (await request(`/api/events?${searchParams({ ...filter, range, limit })}`, EventPageSchema)).items,
  })
}

// ---- Live

// While the app is open, all events arrive (a few a minute, so no filter). They aren't kept here: each
// marks the lists it changes as outdated, and the lists on screen reload.
function onEvent(data: unknown) {
  const event = EventSchema.parse(data)
  if (event.source === 'docker.docker') {
    void queryClient.invalidateQueries({ queryKey: containerListQuery.queryKey })
  } else {
    void queryClient.invalidateQueries({ queryKey: ['events'] }) // only plugin events are stored
  }
  if (event.state) {
    void queryClient.invalidateQueries({ queryKey: ['states'] }) // a problem opened, repeated or ended
  }
}

// After a lost connection: whatever happened meanwhile is unknown, so everything reloads
function onReopen() {
  for (const queryKey of [containerListQuery.queryKey, ['events'], ['states']]) {
    void queryClient.invalidateQueries({ queryKey })
  }
}

// Keeps the events stream open while the calling component is on screen (the app frame). Not reworked
// yet: after the server refuses (logged out, or the API restarting) it only checks the login; it doesn't
// reopen by itself yet.
export function useEventStream() {
  useEffect(() => {
    let opened = false
    return openStream(
      '/api/events/stream',
      [{ event: 'event', onMessage: onEvent }],
      () => {
        if (opened) onReopen() // the browser reconnected after a lost connection
        opened = true
      },
      (readyState) => {
        if (readyState === EventSource.CLOSED) checkLogin(queryClient).catch(() => {}) // only to end the session
      },
    )
  }, [])
}
