import { z } from 'zod'
import { apiQuery } from './client'
import { SeveritySchema, StateSchema, type ProblemFilter } from './states'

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

const EventListSchema = z.object({ items: z.array(EventSchema) }).transform((answer) => answer.items)

// Like a problem filter, plus `state`: true = only events linked to a problem, false = only others
export type EventFilter = ProblemFilter & { state?: boolean }

export type EventQuery = EventFilter & {
  range?: string // default 24h
  limit?: number
}

// The newest stored events matching the filter (one page; older pages come with `next` later)
export function recentEventsQuery(query: EventQuery = {}) {
  return apiQuery('/api/events', EventListSchema, { parameters: { limit: 20, ...query } })
}

// Everything as it happens, as Event, in messages named 'event' (for openStream)
export const eventsStreamUrl = '/api/events/stream'
