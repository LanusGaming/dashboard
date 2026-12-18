import { useQuery } from '@tanstack/react-query'
import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { useEffect } from 'react'
import { currentUserQuery } from '../api/user'
import { AppLayout } from '../layout/AppLayout'
import { LoadingPage } from '../pages/loading/LoadingPage'

// Every page that needs a login lives under this layout (files in routes/_app/). The leading
// underscore means it adds no URL segment: routes/_app/index.tsx is still "/".
export const Route = createFileRoute('/_app')({
  // Before any page in here opens: who is logged in? (Asked once, then taken from the cache.)
  beforeLoad: async ({ context, location }) => {
    const user = await context.queryClient.ensureQueryData(currentUserQuery)
    if (!user) {
      throw redirect({ to: '/login', search: { next: location.href } })
    }
  },
  pendingComponent: LoadingPage, // while beforeLoad waits for the server
  component: LoggedInArea,
})

function LoggedInArea() {
  const { data: user } = useQuery(currentUserQuery)
  const router = useRouter()

  // Logged out while a page is open (logout, or a request found the session ended): have the
  // router check the guard above again
  useEffect(() => {
    if (user === null) {
      void router.invalidate()
    }
  }, [user, router])

  return <AppLayout />
}
