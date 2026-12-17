import { queryOptions, type QueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { isUnauthorized, request } from './client'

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

// Who is logged in, or null when nobody is. This query is the login state: the route guard loads it,
// and it is set to null when a request finds the session has ended (endSession).
export const currentUser = queryOptions({
  queryKey: ['user'],
  queryFn: async (): Promise<User | null> => {
    try {
      return await request('/api/user', UserSchema)
    } catch (error) {
      if (isUnauthorized(error)) {
        return null // not an error, an answer: nobody is logged in
      }
      throw error
    }
  },
  staleTime: Infinity, // only reloaded when we say so (after logging in)
})

// Sets the session cookie. Afterwards, reload currentUser.
export async function login(credentials: Credentials) {
  await request('/api/user/login', z.void(), { method: 'POST', body: JSON.stringify(credentials) })
}

// Ends the session and deletes the cookie. Afterwards, call endSession.
export async function logout() {
  await request('/api/user/logout', z.void(), { method: 'POST' })
}

// Nobody is logged in any more (logged out, or a request got a 401). The route guard then shows the
// login page, and everything loaded for the previous user is dropped, so the next login can't see it.
export function endSession(queryClient: QueryClient) {
  queryClient.setQueryData(currentUser.queryKey, null)
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== currentUser.queryKey[0] })
}

// For when a stream was refused, which can mean the session has ended (a stream can't tell 401 from
// other errors): asks the server who is logged in. Nobody: ends the session and returns false. If the
// server can't be reached, that says nothing about the login: true.
export async function checkLogin(queryClient: QueryClient): Promise<boolean> {
  const user = await queryClient.fetchQuery({ ...currentUser, staleTime: 0 }).catch(() => undefined)
  if (user === null) {
    endSession(queryClient)
    return false
  }
  return true
}
