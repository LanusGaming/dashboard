import { mutationOptions, queryOptions } from '@tanstack/react-query'
import type { z } from 'zod'

// A failed request. The message can be shown to the user as is; `problem` is the API's whole error
// answer (RFC 9457 problem details: type, title, detail, traceId and the type's own fields), for
// troubleshooting and for code that handles a specific kind of error.
export class ApiError extends Error {
  readonly status: number // HTTP status, or 0 if the server couldn't be reached
  readonly problem: Record<string, unknown> | null

  constructor(status: number, message: string, problem: Record<string, unknown> | null = null) {
    super(message)
    this.status = status
    this.problem = problem
  }
}

// The values of a query string. A list repeats the parameter; undefined is left out.
export type RequestParameters = Record<string, string | number | boolean | string[] | undefined>

// ---- Requests

// How to load something from the API. This only describes it; TanStack runs it and keeps the answer:
//   useQuery(containerListQuery)               in a component, which re-renders when the data changes
//   queryClient.fetchQuery(containerListQuery) anywhere else
// The path and the parameters are the query's key, i.e. its name in the cache. So
// invalidateQueries({ queryKey: ['/api/events'] }) reaches every query for that path.
export function apiQuery<Answer>(
  path: string,
  schema: z.ZodType<Answer>,
  settings: {
    parameters?: RequestParameters
    staleTime?: number // ms an answer counts as fresh, i.e. isn't loaded again
    maxRetries?: number // after temporary errors; 5 means waiting up to 31 s in total
  } = {},
) {
  const { parameters = {}, staleTime = 10_000, maxRetries = 5 } = settings
  return queryOptions({
    queryKey: [path, parameters],
    queryFn: () => apiRequest('GET', withParameters(path, parameters), schema),
    staleTime,
    retry: (failureCount, error) => failureCount < maxRetries && isTemporary(error),
    retryDelay,
  })
}

// How to change something: useMutation(loginMutation).mutate(payload). Never repeated after an error,
// since it could happen twice.
export function apiMutation<Payload, Answer>(
  method: 'POST' | 'PATCH' | 'DELETE',
  path: string,
  schema: z.ZodType<Answer>,
) {
  return mutationOptions({ mutationFn: (payload: Payload) => apiRequest(method, path, schema, payload) })
}

// Sends one request and returns the checked answer, or throws an ApiError
async function apiRequest<Answer>(
  method: string,
  path: string,
  schema: z.ZodType<Answer>,
  payload?: unknown,
): Promise<Answer> {
  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers: { Accept: 'application/json', ...(payload !== undefined && { 'Content-Type': 'application/json' }) },
      body: payload === undefined ? undefined : JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
      // Send cookies to our own address only. That's the default; spelled out because the session
      // cookie depends on it.
      credentials: 'same-origin',
    })
  } catch {
    throw new ApiError(0, "The server can't be reached") // fetch only fails when there's no answer at all
  }
  if (!response.ok) {
    throw await errorFrom(response)
  }
  const answer: unknown = response.status === 204 ? undefined : await response.json() // 204 = no content
  return schema.parse(answer)
}

// ---- Errors

// Errors that usually go away by themselves. 0: no answer at all (network, timeout). Not 500, which is
// usually a bug, and nothing else in the 400s: the same request would fail again.
function isTemporary(error: Error): boolean {
  return error instanceof ApiError && [0, 429, 502, 503, 504].includes(error.status)
}

// As long as the server asks for (429 answers say so), otherwise 1, 2, 4, 8, … seconds, at most 30
function retryDelay(failureCount: number, error: Error): number {
  const seconds = error instanceof ApiError ? error.problem?.retryAfterSeconds : undefined
  return typeof seconds === 'number' ? seconds * 1_000 : Math.min(1_000 * 2 ** failureCount, 30_000)
}

// The session has ended or never existed
export function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401
}

// The API explains errors as problem details ({ "detail": "…" }); endpoints not reworked yet still
// answer { "message": "…" }
async function errorFrom(response: Response): Promise<ApiError> {
  // 502 to 504 come from the proxy in front of the API: the API itself isn't answering
  let message = [502, 503, 504].includes(response.status)
    ? "The server isn't answering; it may be restarting"
    : `Request failed (${response.status})`
  let problem: Record<string, unknown> | null = null
  try {
    const body: unknown = await response.json()
    if (body && typeof body === 'object') {
      problem = body as Record<string, unknown>
      const text = problem.detail ?? problem.title ?? problem.message
      if (typeof text === 'string') {
        message = text
      }
    }
  } catch {
    // Not JSON: keep the generic message
  }
  return new ApiError(response.status, message, problem)
}

// /api/metrics with { metric: ['a', 'b'], range: '1h' } → /api/metrics?metric=a&metric=b&range=1h
export function withParameters(path: string, parameters: RequestParameters): string {
  const query = new URLSearchParams()
  for (const [name, value] of Object.entries(parameters)) {
    for (const one of [value ?? []].flat()) {
      query.append(name, String(one))
    }
  }
  return query.size > 0 ? `${path}?${query}` : path
}
