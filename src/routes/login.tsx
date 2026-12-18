import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'
import { currentUserQuery } from '../api/user'
import { LoginPage } from '../pages/login/LoginPage'
import { safeNext } from './-redirect'

// /login?next=/where/you/wanted/to/go
export const Route = createFileRoute('/login')({
  // The URL parameters this page accepts, checked and typed
  validateSearch: z.object({ next: z.string().optional() }),

  // Already logged in (e.g. the session from last time is still valid): skip the form
  beforeLoad: async ({ context, search }) => {
    if (await context.queryClient.ensureQueryData(currentUserQuery)) {
      throw redirect({ href: safeNext(search.next) })
    }
  },

  component: function LoginRoute() {
    const { next } = Route.useSearch()
    return <LoginPage next={safeNext(next)} />
  },
})
