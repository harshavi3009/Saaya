import { useCallback, useEffect, useState } from 'react'
import * as api from '../shared/api.js'
import { useLive } from '../shared/live.js'
import { Card, EmptyState, ErrorState, Spinner } from '../shared/ui'
import { useFamily } from './FamilyContext.jsx'
import { describeEvent, fmtTime, nameOf } from './util.js'

// Feed of everything that happened (events log), newest first.
export default function AlertsScreen() {
  const { clearUnseen } = useFamily()
  const [events, setEvents] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    api.events({ limit: 50 }).then((e) => { setEvents(e); setError('') }).catch((e) => setError(e.message))
  }, [])
  useEffect(() => { load(); clearUnseen() }, [load, clearUnseen])
  useLive((m) => { if (m.kind === 'event') setEvents((l) => (l ? [m.event, ...l.filter((x) => x.id !== m.event.id)] : l)) })

  if (error && !events) return <ErrorState title="Can't load alerts" hint={error} onRetry={load} />
  if (!events) return <Spinner />
  return (
    <div className="p-4 flex flex-col gap-3">
      <h1 className="text-2xl font-bold">Alerts</h1>
      {events.length === 0 ? <EmptyState icon="🌿" title="All quiet" hint="Nothing has happened yet." /> : (
        <ul className="flex flex-col gap-2">
          {events.map((e) => {
            const [icon, text] = describeEvent(e)
            const serious = ['sos', 'task.missed', 'band.drop', 'task.escalated'].includes(e.type)
            return (
              <li key={e.id}>
                <Card className={`flex gap-3 items-start ${serious ? 'border-danger' : ''}`}>
                  <span className="text-2xl">{icon}</span>
                  <div className="flex-1">
                    <div className="font-medium">{text}</div>
                    <div className="text-sm text-sand-500">{fmtTime(e.at)} · {e.source}{e.actor_id && ` · ${nameOf(e.actor_id)}`}</div>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
