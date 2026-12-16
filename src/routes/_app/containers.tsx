import { createFileRoute } from '@tanstack/react-router'
import { ContainersPage } from '../../pages/containers/ContainersPage'

// /containers (behind the login, see ../_app.tsx)
export const Route = createFileRoute('/_app/containers')({
  component: ContainersPage,
})
