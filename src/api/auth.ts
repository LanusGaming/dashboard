import { useSyncExternalStore } from 'react'
import { z } from 'zod'
import { ApiError, request } from './client'

// Logging in and staying logged in. Two tokens are involved:
// - the refresh token (valid for 7 days) is what logging in gives you. It's in an HttpOnly cookie,
//   which only the browser and the server can see.
// - the access token (valid for 15 min) goes with every request. The refresh token gets new ones.
//   It lives only in this file's memory.

const AccessTokenSchema = z.object({
  accessToken: z.string(),
  expiresAt: z.string(), // ISO time, UTC
})
type AccessToken = z.infer<typeof AccessTokenSchema>

export type Credentials = { username: string; password: string }

let accessToken: AccessToken | null = null // null = logged out
let runningRefresh: Promise<void> | null = null
const listeners = new Set<() => void>()

// Sets the refresh cookie, then gets the first access token with it
export async function login(credentials: Credentials) {
  const body = JSON.stringify(credentials)
  await request('/api/auth/login', z.unknown(), { method: 'POST', body })
  await refreshAccessToken()
}

export async function logout() {
  try {
    await request('/api/auth/logout', z.void(), { method: 'POST' })
  } finally {
    setAccessToken(null)
  }
}

// Gets a new access token, or throws. Callers that arrive while one is running share it.
export function refreshAccessToken(): Promise<void> {
  runningRefresh ??= refresh().finally(() => {
    runningRefresh = null
  })
  return runningRefresh
}

async function refresh() {
  try {
    setAccessToken(await request('/api/auth/refresh', AccessTokenSchema, { method: 'POST' }))
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      setAccessToken(null) // the refresh token is missing, expired or revoked
    }
    throw error
  }
}

// request() for everything that needs a login: adds the access token, renewing it first if needed
export async function authenticatedRequest<T>(path: string, schema: z.ZodType<T>, init: RequestInit = {}): Promise<T> {
  if (!accessToken || Date.parse(accessToken.expiresAt) < Date.now() + 30_000) {
    await refreshAccessToken()
  }
  const headers = new Headers(init.headers)
  headers.set('Authorization', `Bearer ${accessToken?.accessToken}`)
  return request(path, schema, { ...init, headers })
}

// For code outside components (route guards)
export function isLoggedIn(): boolean {
  return accessToken !== null
}

// For components: they re-render when it changes
export function useIsLoggedIn(): boolean {
  return useSyncExternalStore(subscribe, isLoggedIn)
}

// The only place that changes the access token, so the listeners always hear about it
function setAccessToken(newAccessToken: AccessToken | null) {
  accessToken = newAccessToken
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
