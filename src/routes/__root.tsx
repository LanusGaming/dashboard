import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, Outlet } from '@tanstack/react-router'
import { ErrorPage } from '../pages/error/ErrorPage'

// What every route's guards and loaders get (set in main.tsx)
export type RouterContext = {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: Outlet,
  // A guard or loader failed (e.g. the server can't be reached)
  errorComponent: ErrorPage,
})
