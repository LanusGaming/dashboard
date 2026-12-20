import { z } from 'zod'
import { windowParameters, type TimeWindow } from '../time'
import { apiQuery } from './client'
import { SeveritySchema, type EventFilter } from './states'

// /api/events: things that happened (management-api docs/api.md, section 6). data/eventsLoader.ts combines
// the stored events and the stream into what a widget shows.

// Not just "Event": that's the name of the browser's own events
export const ServerEventSchema = z.object({
  id: z.number().nullable(), // null: not stored, it only comes through the stream
  type: z.enum(['triggered', 'ended']), // ended: the end of a state
  stateId: z.number().nullable(), // the state it belongs to: the id of the event that started it
  source: z.string(), // <type>.<name>: plugin.docker, docker.docker, …
  event: z.string(),
  key: z.string().nullable(), // what it's about, e.g. the container's name
  time: z.string(),
  decidedAt: z.string(), // later than `time` if the plugin's rule waits for something
  severity: SeveritySchema.nullable(),
  message: z.string(),
  data: z.record(z.string(), z.unknown()),
  triggeredBy: z.string().nullable(), // e.g. unexpected_die; manual: a state ended by hand
})
export type ServerEvent = z.infer<typeof ServerEventSchema>

const EventListSchema = z.object({ items: z.array(ServerEventSchema) }).transform((answer) => answer.items)

// GET /api/events: the newest stored events of a period, newest first
export function eventListQuery(filter: EventFilter, window: TimeWindow, limit: number) {
  return apiQuery('/api/events', EventListSchema, {
    parameters: { ...filter, ...windowParameters(window), limit },
    staleTime: 0,
  })
}

// GET /api/events/stream: every event as it happens, as ServerEvent, in messages named 'event' (for
// openStream). All of them, also those without a severity: the stream is shared by all widgets.
export const eventsStreamUrl = '/api/events/stream?severity=*'
