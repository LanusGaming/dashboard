import { useSyncExternalStore } from 'react'
import * as authApi from '../api/auth'
import { connectTokens } from '../api/client'

export type User = { id: string; name: string }

export type SessionState =
  | { status: 'loading' } // checking the refresh cookie at startup
  | { status: 'anonymous' }
  | { status: 'authenticated'; user: User }

// Refresh this long before the access token expires, so requests never wait for a refresh
const refreshAhead = 60_000

// The login session. The access token lives only in memory (never in localStorage, where any
// injected script could read it); a page reload gets a new one from the refresh cookie.
export class Session {
  private state: SessionState = { status: 'loading' }
  private accessToken: string | null = null
  private refreshing: Promise<boolean> | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  private readonly listeners = new Set<() => void>()

  // Settles once the startup check is done; route guards wait for it
  readonly ready: Promise<void>

  constructor() {
    connectTokens({
      token: () => this.accessToken,
      refresh: () => this.refresh(),
      ended: () => this.end(),
    })
    this.ready = this.refresh().then(() => undefined)
  }

  getState = (): SessionState => this.state

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  async login(username: string, password: string) {
    this.accept(await authApi.login(username, password))
  }

  async logout() {
    try {
      await authApi.logout()
    } finally {
      this.end()
    }
  }

  // One refresh at a time: requests that fail together share it
  refresh(): Promise<boolean> {
    this.refreshing ??= authApi
      .refresh()
      .then((tokens) => {
        if (tokens) {
          this.accept(tokens)
          return true
        }
        this.end()
        return false
      })
      .catch(() => {
        // Server unreachable: treat as logged out; the login page shows the real error on submit
        this.end()
        return false
      })
      .finally(() => {
        this.refreshing = null
      })
    return this.refreshing
  }

  private accept(tokens: authApi.Tokens) {
    this.accessToken = tokens.accessToken
    this.set({ status: 'authenticated', user: userFrom(tokens.accessToken) })

    clearTimeout(this.timer)
    const due = Date.parse(tokens.expiresAt) - Date.now() - refreshAhead
    this.timer = setTimeout(() => void this.refresh(), Math.max(due, 5_000))
  }

  private end() {
    this.accessToken = null
    clearTimeout(this.timer)
    this.set({ status: 'anonymous' })
  }

  private set(state: SessionState) {
    this.state = state
    this.listeners.forEach((listener) => listener())
  }
}

// The user from the access token's payload. Only for display: the APIs verify the token, not us.
function userFrom(token: string): User {
  const payload = token.split('.')[1] ?? ''
  const bytes = Uint8Array.from(atob(payload.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
  const claims = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>
  // .NET writes ClaimTypes either as short names or as their full URIs, depending on the handler
  const claim = (...names: string[]) => names.map((n) => claims[n]).find((v) => typeof v === 'string') as string | undefined
  return {
    id: claim('nameid', 'sub', 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier') ?? '',
    name: claim('unique_name', 'name', 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name') ?? 'Unknown',
  }
}

export const session = new Session()

export function useSession(): SessionState {
  return useSyncExternalStore(session.subscribe, session.getState)
}
