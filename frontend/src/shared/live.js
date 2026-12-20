// useLive(onMessage): live updates from the server (WebSocket /ws?token=...), auto-reconnects.
// Messages: {kind:"event"|"task"|"handover"|"alert"|"circle"|"join_request"|"reset", ...} (see docs/CONTRACT.md).
// All components share ONE connection (opened with the first listener, closed with the last).
// In mock mode it listens to the mock's fake bus instead.
import { useEffect, useRef } from 'react'
import { USE_MOCK } from './api.js'
import { mockSubscribe } from './mock.js'
import { getToken } from './person.js'

const listeners = new Set()
let ws = null
let timer = null

function connect() {
  clearTimeout(timer)
  const token = getToken()
  if (!token || !listeners.size) return
  const proto = location.protocol === 'https:' ? 'wss' : 'ws'
  const sock = new WebSocket(`${proto}://${location.host}/ws?token=${encodeURIComponent(token)}`)
  ws = sock
  sock.onmessage = (e) => {
    let msg
    try { msg = JSON.parse(e.data) } catch { return }
    listeners.forEach((fn) => { try { fn(msg) } catch { /* one bad listener must not stop the rest */ } })
  }
  sock.onclose = () => { if (ws === sock) { ws = null; if (listeners.size) timer = setTimeout(connect, 2000) } }
  sock.onerror = () => sock.close()
}

function subscribe(fn) {
  listeners.add(fn)
  if (!ws) connect()
  return () => {
    listeners.delete(fn)
    if (!listeners.size) { clearTimeout(timer); const s = ws; ws = null; s?.close() }
  }
}

export function useLive(onMessage) {
  const handler = useRef(onMessage)
  handler.current = onMessage

  useEffect(() => {
    const fn = (m) => handler.current?.(m)
    return USE_MOCK ? mockSubscribe(fn) : subscribe(fn)
  }, [])
}
