import { z } from 'zod'
import { apiMutation, apiQuery } from './client'

// /api/user: the logged-in user (management-api docs/api.md, section 3). The login itself is a
// session cookie that only the browser and the server can see; the browser sends it with every
// request by itself.

const UserSchema = z.object({
  id: z.number(),
  name: z.string(),
  role: z.enum(['admin', 'viewer']),
})
export type User = z.infer<typeof UserSchema>

export type Credentials = { username: string; password: string }

// Who is logged in, or null when nobody is. The cached answer is the login state: as soon as it's null,
// LoggedInArea (routes/_app.tsx) leads to the login page. So whoever finds out that the session is over
// only has to load this again or set it to null.
export const currentUserQuery = apiQuery('/api/user', UserSchema.nullable(), {
  staleTime: Infinity, // only reloaded when we say so
})

// Sets the session cookie. Afterwards, load currentUserQuery again.
export const loginMutation = apiMutation<Credentials, void>('POST', '/api/user', z.void())

// Ends the session and deletes the cookie. Afterwards, set currentUserQuery's answer to null.
export const logoutMutation = apiMutation<void, void>('DELETE', '/api/user', z.void())
