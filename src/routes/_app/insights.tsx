import { createFileRoute } from '@tanstack/react-router'
import { InsightsPage } from '../../pages/insights/InsightsPage'

// /insights (behind the login, see ../_app.tsx)
export const Route = createFileRoute('/_app/insights')({
  component: InsightsPage,
})
