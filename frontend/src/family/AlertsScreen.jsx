import { useCallback, useEffect, useState } from 'react'
import * as api from '../shared/api.js'
import { useLive } from '../shared/live.js'
import { Avatar, Card, Glyph, EmptyState, ErrorState, Spinner } from '../shared/ui'
import { useFamily } from './FamilyContext.jsx'
import { describeEvent, fmtTime, nameOf } from './util.js'

const SERIOUS = ['sos', 'task.missed', 'band.drop', 'task.escalated']
const GOOD = ['task.done', 'handover.acknowledged', 'shift.swap_accepted']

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
    <div className="p-5 flex flex-col gap-4">
      <h1 className="text-3xl font-black animate-fade-up">Alerts</h1>
      {events.length === 0 ? <EmptyState icon="leaf" title="All quiet" hint="Nothing has happened yet." /> : (
        <ul className="flex flex-col gap-2.5">
          {events.map((e, i) => {
            const [icon, text] = describeEvent(e)
            const tone = SERIOUS.includes(e.type) ? 'rose' : GOOD.includes(e.type) ? 'mint' : 'white'
            return (
              <li key={e.id}>
                <Card tone={tone} i={Math.min(i, 8)} className="!p-4 flex gap-3 items-center">
                  <span className="w-12 h-12 rounded-full bg-white/70 text-ink flex items-center justify-center shrink-0"><Glyph name={icon} size={24} /></span>
                  <div className="flex-1 min-w-0">
                    <div className="font-extrabold leading-snug">{text}</div>
                    <div className="text-sm font-semibold text-ink-soft/80">{fmtTime(e.at)} · {e.source}{e.actor_id && ` · ${nameOf(e.actor_id)}`}</div>
                  </div>
                  {e.actor_id && <Avatar id={e.actor_id} size={32} />}
                </Card>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
