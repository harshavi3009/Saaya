// <GroupGate need="family|elder|any">: only shows its children when this device is an active member of the
// current group with the right role. It refreshes "who am I" and the group's people (PEOPLE) on open and whenever
// the admin changes the group (live "circle" / "reset" messages). Roles are set by the admin, never picked here.
import { useCallback, useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import * as api from './api.js'
import { useLive } from './live.js'
import { currentGroup, getRole, homeFor, setPeople, signedIn, updateCurrent } from './person.js'
import { Spinner } from './ui'

export default function GroupGate({ need = 'any', children }) {
  const [, setVersion] = useState(0)
  const [loaded, setLoaded] = useState(false)

  const load = useCallback(async () => {
    try {
      const m = await api.whoAmI()
      if (m.status !== 'active') {
        updateCurrent({ status: m.status, person: null })
      } else {
        updateCurrent({ status: 'active', person: m.person, name: m.group.name, group: m.group })
        setPeople((await api.circle()).people)
      }
    } catch { /* offline: keep what this device remembers */ }
    setLoaded(true)
    setVersion((v) => v + 1)
  }, [])

  useEffect(() => { if (signedIn()) load() }, [load])
  useLive((m) => { if (m.kind === 'circle' || m.kind === 'reset') load() })

  const cur = currentGroup()
  if (!cur) return <Navigate to="/welcome" replace />
  if (cur.status === 'pending' || cur.status === 'rejected') return <Navigate to="/waiting" replace />
  if (!signedIn()) return <Navigate to="/" replace />
  const role = getRole()
  if (need === 'family' && role === 'elder') return <Navigate to="/elder" replace />
  if (need === 'elder' && role !== 'elder') return <Navigate to={homeFor(role)} replace />
  if (!loaded) return <Spinner label="Opening your group…" />
  return children
}
