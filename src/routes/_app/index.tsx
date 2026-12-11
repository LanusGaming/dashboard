import { createFileRoute } from '@tanstack/react-router'
import { HomePage } from '../../pages/home/HomePage'

// "/" (behind the login, see ../_app.tsx)
export const Route = createFileRoute('/_app/')({
  component: HomePage,
})
