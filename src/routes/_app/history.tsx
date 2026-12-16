import { createFileRoute } from '@tanstack/react-router'
import { HistoryPage } from '../../pages/history/HistoryPage'

// /history (behind the login, see ../_app.tsx)
export const Route = createFileRoute('/_app/history')({
  component: HistoryPage,
})
