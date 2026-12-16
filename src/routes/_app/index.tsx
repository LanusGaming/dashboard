import { createFileRoute } from '@tanstack/react-router'
import { OverviewPage } from '../../pages/overview/OverviewPage'

// "/" (behind the login, see ../_app.tsx)
export const Route = createFileRoute('/_app/')({
  component: OverviewPage,
})
