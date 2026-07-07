import { useRouteError, isRouteErrorResponse, useNavigate } from 'react-router-dom'
import { AlertTriangle, RotateCw, Home } from 'lucide-react'
import { Button } from '@/components/ui'

/**
 * Route-level error boundary. React Router renders this whenever a route
 * element (or loader) throws, instead of its bare-bones default screen.
 */
export function RouteError() {
  const error = useRouteError()
  const navigate = useNavigate()

  let title = 'Something went wrong'
  let detail = 'An unexpected error occurred while rendering this page.'

  if (isRouteErrorResponse(error)) {
    title = `${error.status} ${error.statusText}`
    detail =
      typeof error.data === 'string' && error.data ? error.data : detail
  } else if (error instanceof Error) {
    detail = error.message
  } else if (typeof error === 'string') {
    detail = error
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="w-full max-w-md rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-expense)]/10 text-[var(--color-expense)]">
          <AlertTriangle size={22} />
        </div>
        <h1 className="mt-4 text-lg font-semibold">{title}</h1>
        <p className="mt-2 break-words text-sm text-[var(--color-muted)]">
          {detail}
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <Button variant="outline" onClick={() => navigate('/')}>
            <Home size={15} />
            Home
          </Button>
          <Button variant="primary" onClick={() => window.location.reload()}>
            <RotateCw size={15} />
            Reload
          </Button>
        </div>
      </div>
    </div>
  )
}
