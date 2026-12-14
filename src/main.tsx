import '@fontsource-variable/inter'
import '@fontsource/dm-mono/400.css'
import '@fontsource/dm-mono/500.css'
import './styles/index.css'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createRouter, RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { refreshAccessToken } from './api/auth'
import { routeTree } from './routeTree.gen'
import { initAppearance } from './theme/appearance'

initAppearance()
// Still logged in from last time? If not, the route guards show the login page.
await refreshAccessToken().catch(() => {})

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 10_000, retry: 1 },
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
