import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { useEffect } from 'react'
import { isLoggedIn, useIsLoggedIn } from '../api/auth'
import { AppLayout } from '../layout/AppLayout'

// Every page that needs a login lives under this layout (files in routes/_app/). The leading
// underscore means it adds no URL segment: routes/_app/index.tsx is still "/".
export const Route = createFileRoute('/_app')({
  // Before any page in here opens: require a login
  beforeLoad: ({ location }) => {
    if (!isLoggedIn()) {
      throw redirect({ to: '/login', search: { next: location.href } })
    }
  },
  component: LoggedInArea,
})

function LoggedInArea() {
  const loggedIn = useIsLoggedIn()
  const router = useRouter()

  // Logged out while a page is open: have the router check the guard above again
  useEffect(() => {
    if (!loggedIn) {
      void router.invalidate()
    }
  }, [loggedIn, router])

  return <AppLayout />
}
