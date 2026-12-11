import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'
import { safeNext } from '../auth/redirect'
import { LoginPage } from '../pages/login/LoginPage'

// /login?next=/where/you/wanted/to/go
export const Route = createFileRoute('/login')({
  // The URL parameters this page accepts, checked and typed
  validateSearch: z.object({ next: z.string().optional() }),

  // Already logged in (e.g. the refresh cookie was still valid): skip the form
  beforeLoad: async ({ context, search }) => {
    await context.session.ready
    if (context.session.getState().status === 'authenticated') {
      throw redirect({ href: safeNext(search.next) })
    }
  },

  component: function LoginRoute() {
    const { next } = Route.useSearch()
    return <LoginPage next={safeNext(next)} />
  },
})
