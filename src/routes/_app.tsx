import { createFileRoute, Outlet, redirect, useLocation, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useSession } from '../auth/session'

// Every page that needs a login lives under this layout (files in routes/_app/). The leading
// underscore means it adds no URL segment: routes/_app/index.tsx is still "/".
export const Route = createFileRoute('/_app')({
  // Before any page in here opens: wait for the startup session check, then require a login
  beforeLoad: async ({ context, location }) => {
    await context.session.ready
    if (context.session.getState().status !== 'authenticated') {
      throw redirect({ to: '/login', search: { next: location.href } })
    }
  },
  component: AppLayout,
})

function AppLayout() {
  const state = useSession()
  const location = useLocation()
  const navigate = useNavigate()

  // The session can also end while a page is open (refresh token expired or revoked)
  useEffect(() => {
    if (state.status === 'anonymous') {
      void navigate({ to: '/login', search: { next: location.href }, replace: true })
    }
  }, [state.status, location.href, navigate])

  return <Outlet />
}
