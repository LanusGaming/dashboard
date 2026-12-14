import type { z } from 'zod'

// A failed request. The message can be shown to the user as is.
export class ApiError extends Error {
  readonly status: number // HTTP status, or 0 if the server couldn't be reached

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

// Sends a request and returns the checked answer. Knows nothing about logins: endpoints that need
// one are called with authenticatedRequest() from ./auth.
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
      // Send cookies to our own address only. That's the default; spelled out because the refresh
      // cookie depends on it.
      credentials: 'same-origin',
    })
  } catch {
    throw new ApiError(0, "The server can't be reached")
  }
}

// Our APIs explain errors as { "message": "…" }
async function errorFrom(response: Response): Promise<ApiError> {
  let message = `Request failed (${response.status})`
  try {
    const body: unknown = await response.json()
    if (body && typeof body === 'object' && 'message' in body && typeof body.message === 'string') {
      message = body.message
    }
  } catch {
    // Not JSON: keep the generic message
  }
  return new ApiError(response.status, message)
}
