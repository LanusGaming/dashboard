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

// Sends a request and returns the checked answer. The session cookie goes along by itself, so this
// is all any request needs.
export async function request<T>(path: string, schema: z.ZodType<T>, init: RequestInit = {}): Promise<T> {
  const response = await send(path, init)
  if (!response.ok) {
    throw await errorFrom(response)
  }
  const body: unknown = response.status === 204 ? undefined : await response.json() // 204 = no content
  return schema.parse(body)
}

// fetch with JSON headers; if there is no answer at all, that becomes an ApiError too
async function send(path: string, init: RequestInit): Promise<Response> {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (init.body) {
    headers.set('Content-Type', 'application/json')
  }
  try {
    return await fetch(path, {
      signal: AbortSignal.timeout(15_000), // a caller can pass its own signal in init
      ...init,
      headers,
      // Send cookies to our own address only. That's the default; spelled out because the session
      // cookie depends on it.
      credentials: 'same-origin',
    })
  } catch {
    throw new ApiError(0, "The server can't be reached")
  }
}

// ---- Retries (TanStack repeats the request and waits in between; these say when and how long)

// Errors that usually go away by themselves. 0: no answer at all (network, timeout). Not 500, which is
// usually a bug, and nothing else in the 400s: the same request would fail again.
const temporaryErrors = [0, 429, 502, 503, 504]

// For a query's `retry`: repeats temporary errors at most this many times
export function retryTemporaryErrors(maxRetries: number) {
  return (failureCount: number, error: Error) =>
    failureCount < maxRetries && error instanceof ApiError && temporaryErrors.includes(error.status)
}

// For a query's `retryDelay`: as long as the server asks for (429 answers say so), otherwise 1, 2, 4, 8, …
// seconds, at most 30
export function retryDelay(failureCount: number, error: Error): number {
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

// A query string: ?metric=a&metric=b&range=1h. A list repeats the parameter; undefined is left out.
export function searchParams(params: Record<string, string | number | boolean | string[] | undefined>): string {
  const query = new URLSearchParams()
  for (const [name, value] of Object.entries(params)) {
    for (const one of [value ?? []].flat()) {
      query.append(name, String(one))
    }
  }
  return query.toString()
}
