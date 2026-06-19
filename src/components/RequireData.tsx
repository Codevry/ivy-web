import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAppStore } from '@/store/appStore'
import { Button, EmptyState, Spinner } from '@/components/ui'

/** Gate a page on having imported data; otherwise prompt the user to upload. */
export function RequireData({ children }: { children: ReactNode }) {
  const loading = useAppStore((s) => s.loading)
  const loaded = useAppStore((s) => s.loaded)

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner className="h-8 w-8" />
      </div>
    )
  }
  if (!loaded) {
    return (
      <EmptyState title="No backup imported yet">
        <p className="mb-4">
          Upload an Ivy Wallet backup (<code>.zip</code> or <code>.json</code>)
          to explore your finances. Your data stays in this browser.
        </p>
        <Link to="/settings">
          <Button variant="primary">Go to Settings to upload</Button>
        </Link>
      </EmptyState>
    )
  }
  return <>{children}</>
}
