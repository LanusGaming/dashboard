import { queryOptions, type QueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { request, retryTemporaryErrors } from './client'

// /api/user: the logged-in user (management-api docs/api.md, section 3). The login itself is a
// session cookie that only the browser and the server can see; the browser sends it with every
// request by itself.

// GET: who is logged in. POST: log in. DELETE: log out.
const userPath = '/api/user'

const UserSchema = z.object({
  id: z.number(),
  name: z.string(),
  role: z.enum(['admin', 'viewer']),
})
export type User = z.infer<typeof UserSchema>

export type Credentials = { username: string; password: string }

// Who is logged in, or null when nobody is. This query is the login state: the route guard loads it,
// and it is set to null when a request finds the session has ended (endSession).
export const currentUserQuery = queryOptions({
  queryKey: ['user'],
  queryFn: () => request(userPath, UserSchema.nullable()),
  staleTime: Infinity, // only reloaded when we say so (after logging in)
  retry: retryTemporaryErrors(2), // fewer than usual: the page stays empty until this is answered
})

// Sets the session cookie. Afterwards, reload currentUserQuery.
export async function login(credentials: Credentials) {
  await request(userPath, z.void(), { method: 'POST', body: JSON.stringify(credentials) })
}

// Ends the session and deletes the cookie. Afterwards, call endSession.
export async function logout() {
  await request(userPath, z.void(), { method: 'DELETE' })
}

// Nobody is logged in any more (logged out, or a request got a 401). The route guard then shows the
// login page, and everything loaded for the previous user is dropped, so the next login can't see it.
export function endSession(queryClient: QueryClient) {
  queryClient.setQueryData(currentUserQuery.queryKey, null)
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== currentUserQuery.queryKey[0] })
}

// For when a stream was refused: a stream doesn't tell why, so this asks the server who is logged in,
// waiting for it like any request if it's restarting. Returns whether someone is; if not, the session is
// ended (the login page shows). Throws if the server still can't be reached.
export async function checkLogin(queryClient: QueryClient): Promise<boolean> {
  const user = await queryClient.fetchQuery({ ...currentUserQuery, staleTime: 0, retry: retryTemporaryErrors(5) })
  if (user === null) {
    endSession(queryClient)
  }
  return user !== null
}
