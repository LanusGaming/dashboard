import { z } from 'zod'
import { apiQuery } from './client'

// /api/states: things that last, from the event that started them to the one that ended them, like
// "jellyfin is down" (management-api docs/api.md, section 6). The API calculates them from the events.

export const SeveritySchema = z.enum(['debug', 'info', 'warning', 'critical'])
export type Severity = z.infer<typeof SeveritySchema>

export const ServerStateSchema = z.object({
  id: z.number(), // of the event that started it; its events have it as their stateId
  source: z.string(),
  event: z.string(),
  key: z.string().nullable(),
  severity: SeveritySchema.nullable(),
  startedAt: z.string(),
  endedAt: z.string().nullable(), // null while it's active
  count: z.number(), // how often it was triggered
  lastTime: z.string(), // of its newest event, like the two below
  lastMessage: z.string(),
  lastData: z.record(z.string(), z.unknown()),
})
export type ServerState = z.infer<typeof ServerStateSchema>

const StateListSchema = z.object({ items: z.array(ServerStateSchema) }).transform((answer) => answer.items)

// The same for events and states. Every given field must match, several values of one field mean any of
// them. * stands for any text. Without `severity`: only those that have one.
export type EventFilter = {
  source?: string[] // <type>.<name>: plugin.docker, docker.docker, …
  event?: string[]
  key?: string[]
  severity?: (Severity | 'none' | '*')[] // none: only without one; *: all
}

// GET /api/states: what is going on right now, newest first
export function activeStatesQuery(filter: EventFilter) {
  return apiQuery('/api/states', StateListSchema, { parameters: { ...filter, active: true }, staleTime: 0 })
}
