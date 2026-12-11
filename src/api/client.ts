import type { z } from 'zod'

// An error the UI can show as is: the API's own message where it sent one
export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

// What the client needs from the session (src/auth/session.ts), connected at startup. Keeps this
// file independent of how login works.
export type TokenSource = {
  token(): string | null
  // Gets a new access token; false if the session is gone
  refresh(): Promise<boolean>
  // Called when the API still says 401 after a refresh: the session has ended
  ended(): void
}

let tokens: TokenSource | null = null

export function connectTokens(source: TokenSource) {
  tokens = source
}

// A request to the management API with the access token. Refreshes the token once on a 401 and
// retries, then checks the response against the schema, so callers get typed, checked data.
export async function api<T>(path: string, schema: z.ZodType<T>, init: RequestInit = {}): Promise<T> {
  let response = await send(path, init, tokens?.token())
  if (response.status === 401 && tokens && (await tokens.refresh())) {
    response = await send(path, init, tokens.token())
  }
  if (response.status === 401) {
    tokens?.ended()
  }
  if (!response.ok) {
    throw await errorFrom(response)
  }
  return schema.parse(response.status === 204 ? undefined : await response.json())
}

// fetch with JSON headers and an optional token; network failures become an ApiError too
export async function send(path: string, init: RequestInit = {}, token?: string | null): Promise<Response> {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  try {
    return await fetch(path, { ...init, headers, credentials: 'same-origin' })
  } catch {
    throw new ApiError(0, "The server can't be reached")
  }
}

export async function errorFrom(response: Response): Promise<ApiError> {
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
