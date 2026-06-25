import { useEffect, useState } from 'react'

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
