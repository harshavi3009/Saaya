import { useCallback, useEffect, useState } from 'react'
import * as api from '../shared/api.js'
import { useLive } from '../shared/live.js'
import { Badge, Button, Card, EmptyState, ErrorState, Spinner } from '../shared/ui'
import { useFamily } from './FamilyContext.jsx'
import { addDays, dateStr, fmtDay, fmtTime, nameOf } from './util.js'

export default function RosterScreen() {
  const { me } = useFamily()
  const [shifts, setShifts] = useState(null)
  const [swaps, setSwaps] = useState([])
  const [error, setError] = useState('')

  const load = useCallback(() => {
    const from = new Date()
    Promise.all([api.shifts(dateStr(from), dateStr(addDays(from, 6))), api.swaps('open')])
      .then(([s, w]) => { setShifts(s); setSwaps(w); setError('') })
      .catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])
  useLive((m) => { if (m.kind === 'event' && m.event.type.startsWith('shift.')) load() })

  const act = (fn) => fn().then(load).catch((e) => setError(e.message))

  if (error && !shifts) return <ErrorState title="Can't load the roster" hint={error} onRetry={load} />
  if (!shifts) return <Spinner />
  const shiftOf = (id) => shifts.find((s) => s.id === id)
  if (shifts.length === 0) return <EmptyState icon="📅" title="No shifts this week" hint="The roster is empty. Ask Rishi to load the seed data." />
  const openFor = (id) => swaps.find((w) => w.shift_id === id)
  const days = [...new Set(shifts.map((s) => s.start.slice(0, 10)))].sort()

  return (
    <div className="p-4 flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Roster</h1>
      {error && <p className="text-danger text-sm">{error}</p>}

      <section>
        <h2 className="font-semibold mb-2">Open swaps</h2>
        {swaps.length === 0 ? <p className="text-sand-500 text-sm">No one is asking for a swap.</p> : (
          <div className="flex flex-col gap-2">
            {swaps.map((w) => {
              const s = shiftOf(w.shift_id)
              return (
                <Card key={w.id} className="flex items-center gap-3">
                  <div className="flex-1">
                    <b>{nameOf(w.from_id)}</b> needs cover
                    {s && <div className="text-sm text-sand-500">{fmtDay(s.start)} · {s.label} {fmtTime(s.start)}–{fmtTime(s.end)}</div>}
                  </div>
                  {w.from_id === me
                    ? <Badge>Your request</Badge>
                    : <Button onClick={() => act(() => api.acceptSwap(w.id, me))}>I'll take it</Button>}
                </Card>
              )
            })}
          </div>
        )}
      </section>

      {days.map((day) => (
        <section key={day}>
          <h2 className="font-semibold mb-2">{fmtDay(day + 'T00:00:00')}</h2>
          <div className="flex flex-col gap-2">
            {shifts.filter((s) => s.start.startsWith(day)).sort((a, b) => a.start.localeCompare(b.start)).map((s) => (
              <Card key={s.id} className={`flex items-center gap-3 ${s.person_id === me ? 'border-brand-600 bg-brand-50' : ''}`}>
                <div className="flex-1">
                  <div className="font-semibold">{nameOf(s.person_id)}{s.person_id === me && ' (you)'}</div>
                  <div className="text-sm text-sand-500">{s.label} · {fmtTime(s.start)}–{fmtTime(s.end)}</div>
                </div>
                {openFor(s.id) ? <Badge tone="warn">Swap requested</Badge>
                  : s.person_id === me && <Button variant="secondary" onClick={() => act(() => api.requestSwap(s.id, me))}>Request swap</Button>}
              </Card>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
