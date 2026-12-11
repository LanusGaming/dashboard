import { z } from 'zod'
import { ApiError, errorFrom, send } from './client'

// The auth API (auth-api): access token in the response, refresh token in an HttpOnly cookie that
// JavaScript never sees. These calls don't need an access token, so they use send() directly.

const Tokens = z.object({
  accessToken: z.string(),
  expiresAt: z.string(), // ISO time, UTC
})
export type Tokens = z.infer<typeof Tokens>

export async function login(username: string, password: string): Promise<Tokens> {
  const response = await send('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  })
  if (response.status === 401) {
    throw new ApiError(401, 'Wrong username or password')
  }
  if (!response.ok) {
    throw await errorFrom(response)
  }
  return Tokens.parse(await response.json())
}

// A new access token from the refresh cookie, or null if there is no (valid) session
export async function refresh(): Promise<Tokens | null> {
  const response = await send('/api/auth/refresh', { method: 'POST' })
  if (response.status === 401) {
    return null
  }
  if (!response.ok) {
    throw await errorFrom(response)
  }
  return Tokens.parse(await response.json())
}

// Revokes the refresh token and deletes its cookie
export async function logout(): Promise<void> {
  await send('/api/auth/logout', { method: 'POST' })
}
