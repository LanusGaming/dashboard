import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { request, searchParams } from './client'

// /api/states: problems, i.e. conditions that last, like "jellyfin is down" (management-api
// docs/api.md, section 6). The API calls them states; the UI calls them problems.

export const SeveritySchema = z.enum(['debug', 'info', 'warning', 'critical'])
export type Severity = z.infer<typeof SeveritySchema>

export const StateSchema = z.object({
  id: z.number(),
  plugin: z.string(),
  event: z.string(),
  key: z.string().nullable(),
  severity: SeveritySchema.nullable(),
  openedAt: z.string(),
  endedAt: z.string().nullable(),
  open: z.boolean(),
  repeats: z.number(),
  message: z.string().nullable(),
  endMessage: z.string().nullable(),
  data: z.record(z.string(), z.unknown()),
})
export type State = z.infer<typeof StateSchema>

const StateListSchema = z.object({ items: z.array(StateSchema) })

// Every given field must match; several values of one field mean any of them. * stands for any text.
export type ProblemFilter = {
  source?: string[] // plugin.<name>
  event?: string[]
  key?: string[]
  severity?: Severity[]
}

// Problems open right now, newest first
export function openProblemsQuery(filter: ProblemFilter = {}) {
  return queryOptions({
    queryKey: ['states', 'open', filter],
    queryFn: async () => (await request(`/api/states?${searchParams({ ...filter, open: true })}`, StateListSchema)).items,
  })
}
