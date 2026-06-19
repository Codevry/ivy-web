import { useEffect } from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { AppLayout } from '@/components/AppLayout'
import { RequireData } from '@/components/RequireData'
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
    children: [
      { index: true, element: withData(<Dashboard />) },
      { path: 'transactions', element: withData(<Transactions />) },
      { path: 'categories', element: withData(<Categories />) },
      { path: 'accounts', element: withData(<Accounts />) },
      { path: 'reports', element: withData(<Reports />) },
      { path: 'settings', element: <Settings /> },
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
