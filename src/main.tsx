import '@fontsource-variable/inter'
import '@fontsource/dm-mono/400.css'
import '@fontsource/dm-mono/500.css'
import './styles/index.css'

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createRouter, RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ApiError, isUnauthorized } from './api/client'
import { endSession } from './api/user'
import { routeTree } from './routeTree.gen'
import { initAppearance } from './theme/appearance'

initAppearance()
// A 401 on any query or action means the session has ended. (Logging in with a wrong password is a
// 401 too; then nobody is logged in anyway.) Run after the current callback, not while TanStack is
// still handling the failed request.
const endSessionOn401 = (error: Error) => {
  if (isUnauthorized(error)) setTimeout(() => endSession(queryClient))
}

const queryClient = new QueryClient({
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

const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: 'intent', // start loading a page's code when a link is hovered
  scrollRestoration: true,
})

// Makes every <Link to="…"> and navigate() in the app type-checked against the real routes
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
