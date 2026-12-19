import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import * as api from '../shared/api.js'
import { USE_MOCK } from '../shared/api.js'
import { Avatar, Card } from '../shared/ui'
import { clearPerson } from '../shared/person.js'
import { useFamily } from './FamilyContext.jsx'
import { nameOf } from './util.js'

// Local time the way the server stores it, e.g. "2026-12-19T19:30:00" (no timezone).
const localIso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 19)

// Menu: Insights, Circle, switch person, demo buttons.
export default function MoreScreen() {
  const { me, role } = useFamily()
  const nav = useNavigate()
  const [note, setNote] = useState('')
  const run = (label, fn) => async () => {
    setNote(`${label}…`)
    try { await fn(); setNote(`${label}: done ✓`) } catch (e) { setNote(`${label}: not available yet (${e.message})`) }
  }
  // Demo: a medicine for Ma. The server's reminder loop then reminds her screen + taps the band.
  const medicineFor = (due) => api.createTask({
    title: 'BP tablet', kind: 'medicine', due_at: localIso(due), repeat: 'none',
    assignee_id: 'ma', notes: 'One tablet with a glass of water', source: 'manual', created_by: me,
  })
  const demo = [
    ['💊', 'Meds now', async () => {
      const t = await medicineFor(new Date())
      await api.demoDueNow(t.id) // uses the server's clock, so it starts right away
    }],
    ['⏱️', 'Meds in 1 min', () => medicineFor(new Date(Date.now() + 60 * 1000))],
    ['⏰', 'Due now', async () => {
      const open = (await api.tasks()).find((t) => t.assignee_id === 'ma' && t.status === 'pending')
      if (!open) throw new Error('no pending task for Ma today')
      await api.demoDueNow(open.id)
    }],
    ['🆘', 'SOS', () => api.sos(me)],
    ['🔚', 'End shift', () => api.demoEndShift()],
    ['♻️', 'Reset', () => api.demoReset().then(() => location.reload())],
  ]
  return (
    <div className="p-5 flex flex-col gap-5">
      <h1 className="text-3xl font-black animate-fade-up">More</h1>
      <div className="grid grid-cols-2 gap-3">
        <Link to="/family/insights" className="contents"><Card tone="lilac" i={0} onClick={() => {}} className="min-h-40 flex flex-col justify-between">
          <span className="text-5xl">📊</span><div><div className="text-2xl font-black">Insights</div><div className="text-sm font-bold text-ink-soft">Digest, gaps, patterns</div></div></Card></Link>
        <Link to="/family/circle" className="contents"><Card tone="sun" i={1} onClick={() => {}} className="min-h-40 flex flex-col justify-between">
          <span className="text-5xl">👪</span><div><div className="text-2xl font-black">Care circle</div><div className="text-sm font-bold text-ink-soft">People, roles, doctor link</div></div></Card></Link>
      </div>
      <Card tone="sky" i={2} className="flex items-center gap-4">
        <Avatar id={me} size={60} ring className="!bg-white/70" />
        <div className="flex-1"><div className="text-sm font-extrabold text-ink-soft">YOU ARE</div><div className="text-2xl font-black">{nameOf(me)}</div></div>
        <button className="press bg-ink text-white font-extrabold rounded-full px-5 min-h-11" onClick={() => { api.logout().catch(() => {}).finally(() => { clearPerson(); nav('/') }) }}>Sign out</button>
      </Card>
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-black">Demo buttons {USE_MOCK && <span className="text-muted text-sm font-bold">(mock mode)</span>}</h2>
        <div className="grid grid-cols-2 gap-3">
          {demo.map(([ic, label, fn], i) => (
            <Card key={label} tone="white" i={i + 3} onClick={run(label, fn)} className="!p-4 flex items-center gap-3">
              <span className="text-2xl">{ic}</span><span className="font-extrabold">{label}</span></Card>
          ))}
        </div>
        {note && <p className="text-sm font-bold text-ink-soft animate-fade-up" role="status">{note}</p>}
      </section>
      {(role === 'lead' || role === 'caregiver') && <SecurityLog />}
    </div>
  )
}

// Security log: who signed in, wrong PINs, emergency card / doctor link views (family only).
const ACTION = {
  'auth.login': 'signed in', 'auth.login_failed': 'wrong PIN', 'auth.logout': 'signed out',
  'emergency.viewed': 'Emergency card opened', 'doctor_link.created': 'made a doctor link',
  'doctor_link.viewed': 'Doctor link opened', 'doctor_link.invalid': 'Unknown doctor link tried',
}
function SecurityLog() {
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  const load = () => api.auditLog(30).then(setRows).catch((e) => setErr(e.message))
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-black">Security log</h2>
        <button className="press bg-lilac-soft font-extrabold rounded-full px-4 min-h-10 text-sm" onClick={load}>{rows ? 'Refresh' : 'Show'}</button>
      </div>
      {err && <p className="text-sm font-bold text-danger">{err}</p>}
      {rows && (rows.length === 0 ? <p className="text-sm font-bold text-muted">Nothing yet.</p> : (
        <ul className="bg-white rounded-3xl divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id} className="px-4 py-3 text-sm">
              <div className="font-extrabold">
                {r.actor_id ? `${nameOf(r.actor_id) || r.actor_id} ` : ''}{ACTION[r.action] || r.action}
                {r.action === 'auth.login_failed' && <span className="text-danger"> !</span>}
              </div>
              <div className="text-muted font-semibold">{r.at.replace('T', ' ').slice(0, 16)}{r.ip ? ` · ${r.ip}` : ''}{r.detail ? ` · ${r.detail}` : ''}</div>
            </li>
          ))}
        </ul>
      ))}
    </section>
  )
}
