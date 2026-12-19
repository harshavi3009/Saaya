import { useCallback, useEffect, useState } from 'react'
import * as api from '../shared/api.js'
import { useLive } from '../shared/live.js'
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, PERSON_TONE, Spinner } from '../shared/ui'
import { useFamily } from './FamilyContext.jsx'
import { addDays, dateStr, fmtDay, fmtTime, nameOf } from './util.js'

const CARD_TONE = { ma: 'rose', rohan: 'sun', priya: 'sky', amit: 'lilac', meena: 'mint' }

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
  useLive((m) => { if (m.kind === 'handover' || (m.kind === 'event' && m.event.type.startsWith('shift.'))) load() })

  const act = (fn) => fn().then(load).catch((e) => setError(e.message))

  if (error && !shifts) return <ErrorState title="Can't load the roster" hint={error} onRetry={load} />
  if (!shifts) return <Spinner />
  if (shifts.length === 0) return <EmptyState icon="📅" title="No shifts this week" hint="The roster is empty. Ask Rishi to load the seed data." />
  const shiftOf = (id) => shifts.find((s) => s.id === id)
  const openFor = (id) => swaps.find((w) => w.shift_id === id)
  const days = [...new Set(shifts.map((s) => s.start.slice(0, 10)))].sort()

  return (
    <div className="p-5 flex flex-col gap-5">
      <h1 className="text-3xl font-black animate-fade-up">Roster</h1>
      {error && <p className="text-danger text-sm font-semibold">{error}</p>}

      {swaps.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-black">Needs cover</h2>
          {swaps.map((w, i) => {
            const s = shiftOf(w.shift_id)
            return (
              <Card key={w.id} tone="ink" i={i} className="flex items-center gap-3">
                <Avatar id={w.from_id} size={46} />
                <div className="flex-1 min-w-0">
                  <div className="font-extrabold">{nameOf(w.from_id)} needs cover</div>
                  {s && <div className="text-sm text-white/70 font-semibold">{fmtDay(s.start)} · {s.label}</div>}
                </div>
                {w.from_id === me
                  ? <Badge tone="glass">Your request</Badge>
                  : <button className="press bg-mint text-ink font-extrabold rounded-full px-4 min-h-11" onClick={() => act(() => api.acceptSwap(w.id, me))}>I'll take it</button>}
              </Card>
            )
          })}
        </section>
      )}

      {days.map((day, di) => (
        <section key={day} className="flex flex-col gap-3">
          <h2 className="text-xl font-black">{fmtDay(day + 'T00:00:00')}</h2>
          {shifts.filter((s) => s.start.startsWith(day)).sort((a, b) => a.start.localeCompare(b.start)).map((s, i) => (
            <Card key={s.id} tone={CARD_TONE[s.person_id] || 'lilac'} i={di + i} className="flex items-center gap-3">
              <Avatar id={s.person_id} size={52} ring className="!bg-white/70" />
              <div className="flex-1 min-w-0">
                <div className="text-xl font-black leading-tight">{nameOf(s.person_id)}{s.person_id === me && ' (you)'}</div>
                <div className="text-sm font-bold text-ink-soft">{s.label} · {fmtTime(s.start)}–{fmtTime(s.end)}</div>
              </div>
              {openFor(s.id) ? <Badge tone="glass">Swap asked</Badge>
                : s.person_id === me && <Button variant="primary" className="!min-h-10 !px-4 text-sm" onClick={() => act(() => api.requestSwap(s.id, me))}>Swap</Button>}
            </Card>
          ))}
        </section>
      ))}
    </div>
  )
}
