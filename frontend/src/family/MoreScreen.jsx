import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import * as api from '../shared/api.js'
import { USE_MOCK } from '../shared/api.js'
import { Avatar, Card } from '../shared/ui'
import { clearPerson } from '../shared/person.js'
import { useFamily } from './FamilyContext.jsx'
import { nameOf } from './util.js'

// Menu: Insights, Circle, switch person, demo buttons.
export default function MoreScreen() {
  const { me } = useFamily()
  const nav = useNavigate()
  const [note, setNote] = useState('')
  const run = (label, fn) => async () => {
    setNote(`${label}…`)
    try { await fn(); setNote(`${label}: done ✓`) } catch (e) { setNote(`${label}: not available yet (${e.message})`) }
  }
  const demo = [
    ['⏰', 'Due now', async () => {
      const open = (await api.tasks()).find((t) => t.assignee_id === 'ma' && t.status === 'pending')
      if (!open) throw new Error('no pending task for Ma today')
      await api.demoDueNow(open.id)
    }],
    ['🆘', 'SOS', () => api.sos('ma')],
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
        <button className="press bg-ink text-white font-extrabold rounded-full px-5 min-h-11" onClick={() => { clearPerson(); nav('/') }}>Switch</button>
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
    </div>
  )
}
