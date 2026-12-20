import { useCallback, useEffect, useState } from 'react'
import * as api from '../shared/api.js'
import { useLive } from '../shared/live.js'
import { PEOPLE } from '../shared/person.js'
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, Glyph, Sheet, Spinner } from '../shared/ui'
import { useFamily } from './FamilyContext.jsx'
import { addDays, dateStr, fmtDay, fmtTime, nameOf } from './util.js'

const CARD_TONE = { ma: 'rose', rohan: 'sun', priya: 'sky', amit: 'lilac', meena: 'mint' }

export default function RosterScreen() {
  const { me, role } = useFamily()
  const canPlan = role === 'admin' || role === 'member'   // caretakers can't plan the roster (only ask for a swap)
  const [adding, setAdding] = useState(false)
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
  const addSheet = <AddShiftSheet open={adding} onClose={() => setAdding(false)} onAdded={() => { setAdding(false); load() }} />
  if (shifts.length === 0) return (
    <>
      <EmptyState icon="calendar" title="No shifts this week"
        hint={canPlan ? 'Plan who looks after Ma, and when.' : "The family hasn't planned any shifts yet."}>
        {canPlan && <Button variant="primary" className="mt-3" onClick={() => setAdding(true)}>Add a shift</Button>}
      </EmptyState>
      {addSheet}
    </>
  )
  const shiftOf = (id) => shifts.find((s) => s.id === id)
  const openFor = (id) => swaps.find((w) => w.shift_id === id)
  const days = [...new Set(shifts.map((s) => s.start.slice(0, 10)))].sort()

  return (
    <div className="p-5 flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3 animate-fade-up">
        <h1 className="text-3xl font-black">Roster</h1>
        {canPlan && (
          <button className="press inline-flex items-center gap-1.5 bg-solid text-on-solid rounded-full pl-3 pr-4 py-2 font-bold text-sm" onClick={() => setAdding(true)}>
            <Glyph name="plus" size={18} /> Add shift
          </button>
        )}
      </div>
      {error && <p className="text-danger text-sm font-semibold">{error}</p>}

      {swaps.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-black">Needs cover</h2>
          {swaps.map((w, i) => {
            const s = shiftOf(w.shift_id)
            return (
              <Card key={w.id} tone="lime" i={i} className="flex items-center gap-3">
                <Avatar id={w.from_id} size={46} />
                <div className="flex-1 min-w-0">
                  <div className="font-extrabold">{nameOf(w.from_id)} needs cover</div>
                  {s && <div className="text-sm text-ink font-bold">{fmtDay(s.start)} · {s.label}</div>}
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
              {canPlan && (
                <button className="press w-10 h-10 shrink-0 rounded-full bg-white/60 text-ink font-black" aria-label={`Remove ${nameOf(s.person_id)}'s ${s.label || 'shift'}`}
                  onClick={() => { if (confirm(`Remove ${nameOf(s.person_id)}'s ${s.label || 'shift'} on ${fmtDay(s.start)}?`)) act(() => api.removeShift(s.id)) }}>×</button>
              )}
            </Card>
          ))}
        </section>
      ))}
      {addSheet}
    </div>
  )
}

const inputCls = 'w-full min-h-13 px-4 rounded-2xl border-2 border-line bg-surface font-semibold outline-none focus:border-solid'
// Quick picks; a shift that ends at or before it starts ends the next day (night shift)
const PRESETS = [['Morning', '08:00', '14:00'], ['Evening', '14:00', '20:00'], ['Night', '20:00', '08:00'], ['Full day', '08:00', '20:00']]

function AddShiftSheet({ open, onClose, onAdded }) {
  const helpers = PEOPLE.filter((p) => p.role !== 'elder' && p.role !== 'removed')
  const [form, setForm] = useState({ person_id: '', day: dateStr(new Date()), label: 'Morning', start: '08:00', end: '14:00', week: false })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))
  const person = form.person_id || helpers[0]?.id || ''
  const overnight = form.end <= form.start
  const save = async () => {
    if (!person) return setErr('Nobody to put on the roster yet. Invite family or a caretaker first.')
    const endDay = overnight ? dateStr(addDays(new Date(form.day + 'T00:00:00'), 1)) : form.day
    setBusy(true); setErr('')
    try {
      await api.addShifts({ person_id: person, start: `${form.day}T${form.start}:00`, end: `${endDay}T${form.end}:00`,
        label: form.label.trim(), days: form.week ? 7 : 1 })
      onAdded()
    } catch (e) { setErr(e.message) }
    setBusy(false)
  }
  return (
    <Sheet open={open} onClose={onClose} title="Add a shift">
      <div className="flex flex-col gap-3">
        <select className={inputCls} value={person} onChange={set('person_id')} aria-label="Who">
          {helpers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Shift">
          {PRESETS.map(([label, a, b]) => (
            <button key={label} type="button" aria-pressed={form.label === label}
              className={`press rounded-full px-4 min-h-10 font-bold text-sm border-2 ${form.label === label ? 'bg-solid text-on-solid border-solid' : 'border-line'}`}
              onClick={() => setForm((f) => ({ ...f, label, start: a, end: b }))}>{label}</button>
          ))}
        </div>
        <input type="date" className={inputCls} value={form.day} onChange={set('day')} aria-label="Day" />
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-sm font-bold text-muted">From<input type="time" className={inputCls + ' text-fg'} value={form.start} onChange={set('start')} /></label>
          <label className="flex flex-col gap-1 text-sm font-bold text-muted">To<input type="time" className={inputCls + ' text-fg'} value={form.end} onChange={set('end')} /></label>
        </div>
        {overnight && <p className="text-sm font-bold text-muted">Ends the next morning.</p>}
        <input className={inputCls} placeholder="Name (e.g. Morning)" value={form.label} onChange={set('label')} maxLength={30} aria-label="Shift name" />
        <label className="flex items-center gap-3 font-bold">
          <input type="checkbox" className="w-6 h-6 accent-[var(--color-lime)]" checked={form.week} onChange={set('week')} />
          Every day for a week
        </label>
        {err && <p className="text-sm font-bold text-danger" role="status">{err}</p>}
        <Button variant="primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : form.week ? 'Add 7 shifts' : 'Add shift'}</Button>
      </div>
    </Sheet>
  )
}
