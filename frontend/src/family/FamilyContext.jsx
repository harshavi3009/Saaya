import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { USE_MOCK, health } from '../shared/api.js'
import { useLive } from '../shared/live.js'
import { getPerson, getRole } from '../shared/person.js'

const Ctx = createContext(null)
export const useFamily = () => useContext(Ctx)

// Short two-tone beep (no audio file needed). Browsers only allow sound after a tap, so errors are ignored.
function beep() {
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)()
    ;[880, 660].forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain()
      o.frequency.value = f; o.connect(g); g.connect(ac.destination)
      g.gain.setValueAtTime(0.2, ac.currentTime + i * 0.25)
      o.start(ac.currentTime + i * 0.25); o.stop(ac.currentTime + i * 0.25 + 0.2)
    })
  } catch { /* ignore */ }
}

// Holds the current person + the live alert banner shown on every family screen (H5).
export function FamilyProvider({ children }) {
  const me = getPerson()
  const role = getRole()   // set by the group admin (see GroupGate)
  const [alert, setAlert] = useState(null)
  const [unseen, setUnseen] = useState(0)
  const timer = useRef()
  const [online, setOnline] = useState(true)

  // Ping the server every 8 s so a dropped connection is visible instead of silent.
  useEffect(() => {
    if (USE_MOCK) return
    const ping = () => health().then(() => setOnline(true)).catch(() => setOnline(false))
    ping()
    const id = setInterval(ping, 8000)
    return () => clearInterval(id)
  }, [])

  const onMessage = useCallback((m) => {
    if (m.kind !== 'alert') return
    if (m.to && m.to.length && !m.to.includes(me)) return // not for me
    setAlert(m)
    setUnseen((n) => n + 1)
    if (m.level >= 2) beep()
    clearTimeout(timer.current)
    if (m.level < 4) timer.current = setTimeout(() => setAlert(null), 15000) // SOS stays until dismissed
  }, [me])
  useLive(onMessage)
  const dismissAlert = useCallback(() => setAlert(null), [])
  const clearUnseen = useCallback(() => setUnseen(0), [])

  return (
    <Ctx.Provider value={{ me, role, online, alert, dismissAlert, unseen, clearUnseen }}>
      {children}
    </Ctx.Provider>
  )
}
