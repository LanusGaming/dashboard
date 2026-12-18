import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { request } from './client'

// /api/containers: which containers exist and what state they're in, live from Docker
// (management-api docs/api.md, section 4). Their numbers (CPU, memory, …) come from metrics.ts.

const ContainerSchema = z.object({
  name: z.string(),
  stack: z.string().nullable(), // the compose project; null outside compose
  image: z.string(),
  state: z.enum(['created', 'running', 'restarting', 'paused', 'exited', 'removing', 'dead']),
  health: z.enum(['healthy', 'unhealthy', 'starting']).nullable(), // null: no healthcheck
  startedAt: z.string().nullable(),
})
export type Container = z.infer<typeof ContainerSchema>

const ContainerListSchema = z.object({ items: z.array(ContainerSchema) })

// All containers, stopped ones too. The events stream marks it outdated when a container changes.
export const containerListQuery = queryOptions({
  queryKey: ['containers'],
  queryFn: async () => (await request('/api/containers', ContainerListSchema)).items,
})
