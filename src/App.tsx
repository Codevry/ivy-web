import { useEffect } from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { AppLayout } from '@/components/AppLayout'
import { RequireData } from '@/components/RequireData'
import { RouteError } from '@/components/RouteError'
import { useAppStore } from '@/store/appStore'
import Dashboard from '@/pages/Dashboard'
import Transactions from '@/pages/Transactions'
import Categories from '@/pages/Categories'
import Accounts from '@/pages/Accounts'
import Reports from '@/pages/Reports'
import Settings from '@/pages/Settings'

function withData(node: React.ReactNode) {
  return <RequireData>{node}</RequireData>
}

const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    // Catches AppLayout-level errors (full-page fallback).
    errorElement: <RouteError />,
    children: [
      // Per-child errorElement renders inside the layout's Outlet, so the
      // sidebar/header stay intact when a single page throws.
      { index: true, element: withData(<Dashboard />), errorElement: <RouteError /> },
      { path: 'transactions', element: withData(<Transactions />), errorElement: <RouteError /> },
      { path: 'categories', element: withData(<Categories />), errorElement: <RouteError /> },
      { path: 'accounts', element: withData(<Accounts />), errorElement: <RouteError /> },
      { path: 'reports', element: withData(<Reports />), errorElement: <RouteError /> },
      { path: 'settings', element: <Settings />, errorElement: <RouteError /> },
    ],
  },
])

export default function App() {
  const init = useAppStore((s) => s.init)
  useEffect(() => {
    void init()
  }, [init])
  return <RouterProvider router={router} />
}
