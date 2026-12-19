// useLive(onMessage): live updates from the server (WebSocket /ws), auto-reconnects.
// Messages: {kind:"event"|"task"|"handover"|"alert", ...} (see docs/CONTRACT.md).
// In mock mode it listens to the mock's fake bus instead.
import { useEffect, useRef } from 'react'
import { USE_MOCK } from './api.js'
import { mockSubscribe } from './mock.js'
import { getToken } from './person.js'

export function useLive(onMessage) {
  const handler = useRef(onMessage)
  handler.current = onMessage

  useEffect(() => {
    if (USE_MOCK) return mockSubscribe((m) => handler.current?.(m))

    let ws, timer, closed = false
    const connect = () => {
      const proto = location.protocol === 'https:' ? 'wss' : 'ws'
      ws = new WebSocket(`${proto}://${location.host}/ws?token=${encodeURIComponent(getToken() || '')}`)
      ws.onmessage = (e) => {
        try { handler.current?.(JSON.parse(e.data)) } catch { /* ignore bad message */ }
      }
      ws.onclose = () => { if (!closed) timer = setTimeout(connect, 2000) }
      ws.onerror = () => ws.close()
    }
    connect()
    return () => { closed = true; clearTimeout(timer); ws?.close() }
  }, [])
}
