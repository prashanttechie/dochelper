'use client'

import { useEffect, useState } from 'react'

const COOKIE_NAME = 'dh_vid'
const COOKIE_MAX_AGE = 365 * 24 * 60 * 60

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'))
  return match ? decodeURIComponent(match[1]) : null
}

function setCookie(name: string, value: string, maxAge: number): void {
  document.cookie = `${name}=${encodeURIComponent(value)}; max-age=${maxAge}; path=/; SameSite=Lax`
}

function makeId(): string {
  // crypto.randomUUID() requires a secure context; fall back for HTTP
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return Date.now().toString(36) + Math.random().toString(36).slice(2)
}

export function VisitorCounter() {
  const [count, setCount] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false

    async function track() {
      try {
        const existing = getCookie(COOKIE_NAME)
        let res: Response

        if (existing) {
          res = await fetch('/api/visitors')
        } else {
          res = await fetch('/api/visitors', { method: 'POST' })
          if (res.ok) setCookie(COOKIE_NAME, makeId(), COOKIE_MAX_AGE)
        }

        if (!res.ok) return
        const data = await res.json()
        const n = typeof data.count === 'number' ? data.count : Number(data.count)
        if (!cancelled && !isNaN(n)) setCount(n)
      } catch {
        // silently skip — visitor counter is non-critical
      }
    }

    track()
    return () => { cancelled = true }
  }, [])

  if (count === null) return null

  return (
    <p className="text-xs text-muted-foreground mt-2">
      {count.toLocaleString()} {count === 1 ? 'visitor' : 'visitors'} so far
    </p>
  )
}
