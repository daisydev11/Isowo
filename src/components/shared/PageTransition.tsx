import { useEffect, useRef, useState, type ReactElement } from 'react'
import { useLocation, useOutlet } from 'react-router-dom'

/**
 * Swaps routed pages the way the reference does: the old page fades out in
 * 90ms, then the new page fades in and rises 8px. Use it in place of <Outlet />.
 */
export function PageTransition() {
  const location = useLocation()
  const outlet = useOutlet()
  const [shown, setShown] = useState<{ key: string; element: ReactElement | null }>({ key: location.pathname, element: outlet })
  const [leaving, setLeaving] = useState(false)
  const latest = useRef(outlet)
  latest.current = outlet

  useEffect(() => {
    if (location.pathname === shown.key) {
      // Same page, new search params or state: keep the element fresh without animating.
      setShown((current) => ({ ...current, element: latest.current }))
      return
    }
    setLeaving(true)
    const timer = window.setTimeout(() => {
      setShown({ key: location.pathname, element: latest.current })
      setLeaving(false)
      window.scrollTo({ top: 0 })
      document.getElementById('app-main')?.scrollTo({ top: 0 })
    }, 90)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search])

  return (
    <div key={shown.key} className={leaving ? 'page-out' : 'page-in'}>
      {shown.element}
    </div>
  )
}
