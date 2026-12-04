import { useEffect, useState } from 'react'

import { localStock } from './local-api'

// Live stock from the Worker (GET /api/stock). Loading, error and ready are
// all real states the pages render. A static build with no Worker falls back
// to the seed stock so the badges still work.
export type StockState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; stock: Record<string, number> }

let cache: Promise<Record<string, number>> | null = null
function load() {
  cache ??= fetch('/api/stock')
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status))
      return r.json() as Promise<{ stock: Record<string, number> }>
    })
    .then((d) => (d && d.stock ? d.stock : Promise.reject(new Error('no stock'))))
    .catch(() => localStock())
  return cache
}

export function useStock(): StockState {
  const [state, setState] = useState<StockState>({ status: 'loading' })
  useEffect(() => {
    let live = true
    load().then(
      (stock) => live && setState({ status: 'ready', stock }),
      () => live && setState({ status: 'error' }),
    )
    return () => {
      live = false
    }
  }, [])
  return state
}
