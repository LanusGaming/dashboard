import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { ApiError, isUnauthorized } from './client'
import { endSession } from './user'

// The app's one cache for data from the server. Its own file so the live streams (streams.ts) can
// write into it too, not only the components.

// A 401 on any query or action means the session has ended. (Logging in with a wrong password is a
// 401 too; then nobody is logged in anyway.) Run after the current callback, not while TanStack is
// still handling the failed request.
const endSessionOn401 = (error: Error) => {
  if (isUnauthorized(error)) setTimeout(() => endSession(queryClient))
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: endSessionOn401 }),
  mutationCache: new MutationCache({ onError: endSessionOn401 }),
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      // Once more after a network or server error; never after a 4xx (it would just fail again)
      retry: (failures, error) => failures < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
    },
  },
})
