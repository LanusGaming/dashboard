import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { isUnauthorized } from '../api/client'
import { currentUserQuery } from '../api/user'

// The app's one cache for data from the server. Its own file so the live streams (streams.ts) can
// write into it too, not only the components. How a single request behaves is set in api/client.ts.

// A 401 on any query or action means nobody is logged in any more, which leads to the login page (see
// currentUserQuery). Logging in with a wrong password is a 401 too; then nobody is logged in anyway.
const handleError = (error: Error) => {
  if (isUnauthorized(error)) queryClient.setQueryData(currentUserQuery.queryKey, null)
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: handleError }),
  mutationCache: new MutationCache({ onError: handleError }),
})
