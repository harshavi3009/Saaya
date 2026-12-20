import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import * as api from '../shared/api.js'
import { USE_MOCK } from '../shared/api.js'
import { Avatar, Card, Glyph, ThemeToggle } from '../shared/ui'
import { currentGroup } from '../shared/person.js'
import { useLive } from '../shared/live.js'
import { useFamily } from './FamilyContext.jsx'
import { nameOf } from './util.js'

// Local time the way the server stores it, e.g. "2026-12-19T19:30:00" (no timezone).
const localIso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 19)

// Menu: Insights, Circle, switch person, demo buttons.
export default function MoreScreen() {
  const { me, role } = useFamily()
  const [note, setNote] = useState('')
  const run = (label, fn) => async () => {
    setNote(`${label}…`)
    try { await fn(); setNote(`${label}: done`) } catch (e) { setNote(`${label}: not available yet (${e.message})`) }
  }
  // Demo: a medicine for Ma. The server's reminder loop then reminds her screen + taps the band.
  const medicineFor = (due) => api.createTask({
    title: 'BP tablet', kind: 'medicine', due_at: localIso(due), repeat: 'none',
    assignee_id: 'ma', notes: 'One tablet with a glass of water', source: 'manual', created_by: me,
  })
  const demo = [
    ['pill', 'Meds now', async () => {
      const t = await medicineFor(new Date())
      await api.demoDueNow(t.id) // uses the server's clock, so it starts right away
    }],
    ['hourglass', 'Meds in 1 min', () => medicineFor(new Date(Date.now() + 60 * 1000))],
    ['bell', 'Due now', async () => {
      const open = (await api.tasks()).find((t) => t.assignee_id === 'ma' && t.status === 'pending')
      if (!open) throw new Error('no pending task for Ma today')
      await api.demoDueNow(open.id)
    }],
    ['lifebuoy', 'SOS', () => api.sos(me)],
    ['swap', 'End shift', () => api.demoEndShift()],
    ...(role === 'admin' ? [['sparkle', 'Reset', () => api.demoReset().then(() => location.reload())]] : []),
  ]
  return (
    <div className="p-5 flex flex-col gap-5">
      <div className="flex items-center justify-between animate-fade-up"><h1 className="text-3xl font-black">More</h1><ThemeToggle /></div>
      <div className="grid grid-cols-2 gap-3">
        <Link to="/family/insights" className="contents"><Card tone="lilac" i={0} onClick={() => {}} className="min-h-40 flex flex-col justify-between">
          <span className="w-14 h-14 rounded-2xl bg-ink/90 text-lilac flex items-center justify-center"><Glyph name="note" size={30} /></span><div><div className="text-2xl font-black">Insights</div><div className="text-sm font-bold text-ink-soft">Digest, gaps, patterns</div></div></Card></Link>
        <Link to="/family/circle" className="contents"><Card tone="sun" i={1} onClick={() => {}} className="min-h-40 flex flex-col justify-between">
          <span className="w-14 h-14 rounded-2xl bg-ink/90 text-sun flex items-center justify-center"><Glyph name="link" size={30} /></span><div><div className="text-2xl font-black">Care circle</div><div className="text-sm font-bold text-ink-soft">People, roles, doctor link</div></div></Card></Link>
      </div>
      {role === 'admin' && (
        <Link to="/family/invite" className="contents"><Card tone="mint" i={2} onClick={() => {}} className="flex items-center gap-4">
          <span className="w-14 h-14 rounded-2xl bg-ink/90 text-mint flex items-center justify-center"><Glyph name="plus" size={30} /></span>
          <div className="flex-1"><div className="text-2xl font-black">Invite family</div><div className="text-sm font-bold text-ink-soft">Invite code {currentGroup()?.group?.code}</div></div>
          <span className="press bg-ink text-white font-extrabold rounded-full px-5 min-h-11 flex items-center">Show</span>
        </Card></Link>
      )}
      <Card tone="sky" i={2} className="flex items-center gap-4">
        <Avatar id={me} size={60} ring className="!bg-white/70" />
        <div className="flex-1"><div className="text-sm font-extrabold text-ink-soft">YOU ARE</div><div className="text-2xl font-black">{nameOf(me)}</div></div>
        <Link to="/profile" className="press bg-solid text-on-solid font-extrabold rounded-full px-5 min-h-11 flex items-center">Profile</Link>
      </Card>
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-black">Demo buttons {USE_MOCK && <span className="text-muted text-sm font-bold">(mock mode)</span>}</h2>
        <div className="grid grid-cols-2 gap-3">
          {demo.map(([ic, label, fn], i) => (
            <Card key={label} tone="white" i={i + 3} onClick={run(label, fn)} className="!p-4 flex items-center gap-3">
              <span className="w-10 h-10 rounded-full bg-lilac-soft text-lilac flex items-center justify-center"><Glyph name={ic} size={22} /></span><span className="font-extrabold">{label}</span></Card>
          ))}
        </div>
        {role !== 'caretaker' && <BandSwitch />}
        {note && <p className="text-sm font-bold text-fg-soft animate-fade-up" role="status">{note}</p>}
      </section>
    </div>
  )
}


// Switch under the demo buttons: "medicine buzz only". On = the band taps only for medicine reminders
// (so "Meds now" still taps); no taps for other reminders, done, SOS or its own drop/obstacle warnings.
function BandSwitch() {
  const [on, setOn] = useState(null)   // null = not loaded (hidden if the server doesn't know the switch)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { api.bandMode().then((r) => setOn(!!r.medicine_only)).catch(() => setOn(null)) }, [])
  useLive((m) => { if (m.kind === 'band_mode') setOn(!!m.medicine_only) })
  if (on === null) return null
  const flip = async () => {
    setBusy(true); setErr('')
    try { setOn((await api.setBandMode(!on)).medicine_only) } catch (e) { setErr(e.message) }
    setBusy(false)
  }
  return (
    <Card tone="white" i={9} className="!p-4 flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <span className="w-10 h-10 shrink-0 rounded-full bg-lilac-soft text-lilac flex items-center justify-center"><Glyph name="pill" size={22} /></span>
        <div className="flex-1 min-w-0">
          <div className="font-extrabold">Band: medicine buzz only</div>
          <div className="text-xs font-bold text-muted">{on ? 'The band taps only for medicine reminders.' : 'The band taps for everything.'}</div>
        </div>
        <button type="button" role="switch" aria-checked={on} aria-label="Band: medicine buzz only" disabled={busy} onClick={flip}
          className={`press relative shrink-0 w-16 h-9 rounded-full transition-colors duration-200 disabled:opacity-60 ${on ? 'bg-lime' : 'bg-muted/40'}`}>
          <span className={`absolute top-1 left-1 w-7 h-7 rounded-full bg-white shadow transition-transform duration-200 ${on ? 'translate-x-7' : ''}`} />
        </button>
      </div>
      {err && <p className="text-xs font-bold text-danger" role="status">{err}</p>}
    </Card>
  )
}
