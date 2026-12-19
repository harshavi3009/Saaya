import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import * as api from '../shared/api.js'
import { Badge, Button, Card, Spinner } from '../shared/ui'
import { useFamily } from './FamilyContext.jsx'
import { PEOPLE } from '../shared/person.js'
import { fmtDay, fmtTime } from './util.js'

// What each role can do (matches docs/CONTRACT.md: "Helpers only see tasks assigned to them").
const ROLES = {
  elder: { label: 'Elder', can: ['Sees one task at a time in Elder Mode', 'Marks tasks done', 'Presses SOS'] },
  lead: { label: 'Lead', can: ['Sees every task, the roster, alerts and handovers', 'Gets alerts first when Ma misses something', 'Adds tasks, swaps shifts, uses Ask and Insights', 'Creates doctor links'] },
  caregiver: { label: 'Caregiver', can: ['Sees every task, the roster and alerts', 'Takes handovers and swaps', 'Adds tasks, uses Ask and Insights'] },
  helper: { label: 'Helper', can: ['Only sees tasks assigned to them', 'Marks their own tasks done'] },
}

export default function CircleScreen() {
  const { me, role } = useFamily()
  const [circle, setCircle] = useState(null)
  const [link, setLink] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    api.circle().then(setCircle).catch(() => setCircle({ name: 'Care circle', people: PEOPLE }))
  }, [])

  const makeLink = async () => {
    setBusy(true); setMsg('')
    try { setLink(await api.createDoctorLink(me, 24)) } catch (e) { setMsg(`Couldn't create the link (${e.message}).`) }
    setBusy(false)
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(link.url); setMsg('Copied ✓') } catch { setMsg('Press and hold the link to copy it.') }
  }

  if (!circle) return <Spinner />
  return (
    <div className="p-4 flex flex-col gap-5">
      <div><Link to="/family/more" className="text-brand-700">← More</Link><h1 className="text-2xl font-bold">{circle.name}</h1></div>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">People</h2>
        {circle.people.map((p) => {
          const emoji = PEOPLE.find((x) => x.id === p.id)?.emoji || '🙂'
          return (
            <Card key={p.id} className="flex items-center gap-3">
              <span className="text-3xl">{emoji}</span>
              <div className="flex-1"><div className="font-semibold">{p.name}{p.id === me && ' (you)'}</div></div>
              <Badge tone={p.role === 'lead' ? 'brand' : 'neutral'}>{ROLES[p.role]?.label || p.role}</Badge>
            </Card>
          )
        })}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">What each role can see</h2>
        {Object.entries(ROLES).map(([key, r]) => (
          <Card key={key} className={key === role ? 'border-brand-600 bg-brand-50' : ''}>
            <div className="font-semibold">{r.label}{key === role && ' · your role'}</div>
            <ul className="list-disc ml-5 text-sm text-sand-500">{r.can.map((c) => <li key={c}>{c}</li>)}</ul>
          </Card>
        ))}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Doctor link</h2>
        <p className="text-sm text-sand-500">A read-only summary (medicines taken, readings, questions) that expires on its own.</p>
        {role === 'helper' ? <Card className="text-sm text-sand-500">Only family members can create doctor links.</Card> : (
          <Button disabled={busy} onClick={makeLink}>{link ? 'Make a new link' : 'Create 24-hour doctor link'}</Button>
        )}
        {link && (
          <Card className="break-all">
            <a href={link.url} target="_blank" rel="noreferrer" className="text-brand-700 underline">{link.url}</a>
            <div className="text-sm text-sand-500 mt-1">Expires {fmtDay(link.expires_at)} {fmtTime(link.expires_at)}</div>
            <Button variant="secondary" className="mt-2" onClick={copy}>Copy link</Button>
          </Card>
        )}
        {msg && <p className="text-sm text-sand-500">{msg}</p>}
      </section>
    </div>
  )
}
