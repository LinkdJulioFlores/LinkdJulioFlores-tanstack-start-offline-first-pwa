import { useEffect, useState } from 'react'

// Probe a tiny same-origin endpoint instead of relying only on browser
// connection hints. This answers "can this app reach its own server right
// now?" which is the signal the outbox/UI actually care about.
async function probeReachability() {
  try {
    const response = await fetch('/api/health', {
      method: 'HEAD',
      cache: 'no-store',
    })

    return response.ok
  } catch {
    return false
  }
}

// Browser online/offline events are not always enough in devtools-driven
// offline simulations. This hook adds a same-origin reachability probe so UI
// state better matches whether requests can actually succeed.
export function useServerReachability() {
  const [isReachable, setIsReachable] = useState(true)

  useEffect(() => {
    let cancelled = false

    const updateReachability = async () => {
      const reachable = await probeReachability()

      if (!cancelled) {
        setIsReachable(reachable)
      }
    }

    const handleOnline = () => {
      void updateReachability()
    }

    const handleOffline = () => {
      setIsReachable(false)
    }

    void updateReachability()

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    window.addEventListener('focus', handleOnline)

    // Keep the signal fresh even when the browser does not fire an explicit
    // online/offline transition, which can happen in devtools simulations or
    // when local networking changes underneath an already-open tab.
    const interval = window.setInterval(() => {
      void updateReachability()
    }, 5000)

    return () => {
      cancelled = true
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('focus', handleOnline)
      window.clearInterval(interval)
    }
  }, [])

  return isReachable
}
