import { Box, ChartLine, History, LayoutGrid } from 'lucide-react'

// The four main pages, in order. The top bar (desktop) and the tab bar (phone) both show this list.
// `to` is checked against the real routes, so a typo here is a build error.
export const mainPages = [
  { to: '/', label: 'Overview', icon: LayoutGrid },
  { to: '/containers', label: 'Containers', icon: Box },
  { to: '/insights', label: 'Insights', icon: ChartLine },
  { to: '/history', label: 'History', icon: History },
] as const
