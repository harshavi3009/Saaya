import { useEffect, useState } from 'react'
import * as api from '../shared/api.js'
import { Avatar, BackLink, Badge, Button, Card, LinkIcon, Spinner } from '../shared/ui'
import { useFamily } from './FamilyContext.jsx'
import { Link } from 'react-router-dom'
import { PEOPLE } from '../shared/person.js'
import { fmtDay, fmtTime } from './util.js'

// What each role can do. Roles are given by the group admin (admin > member > caretaker; elder = Ma's phone).
const ROLES = {
  admin: { label: 'Admin', tone: 'sun', can: ['Everything a member can do', 'Accepts join requests and chooses roles', 'Removes people, makes a new invite code', 'Sees the security log'] },
  member: { label: 'Member', tone: 'sky', can: ['Sees every task, the roster and alerts', 'Takes handovers and swaps, gets alerts when Ma misses something', 'Adds tasks, uses Ask and Insights, creates doctor links'] },
  caretaker: { label: 'Caretaker', tone: 'mint', can: ['Only sees tasks assigned to them', 'Marks their own tasks done'] },
  elder: { label: 'Elder', tone: 'rose', can: ['Sees one task at a time in Elder Mode', 'Marks tasks done', 'Presses SOS'] },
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
    try { await navigator.clipboard.writeText(link.url); setMsg('Copied') } catch { setMsg('Press and hold the link to copy it.') }
  }

  if (!circle) return <Spinner />
  return (
    <div className="p-5 flex flex-col gap-6">
      <div className="animate-fade-up"><BackLink to="/family/more" /><h1 className="text-3xl font-black mt-2">{circle.name}</h1></div>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black">People</h2>
          {role === 'admin' && <Link to="/profile" className="press bg-white rounded-full px-4 min-h-10 flex items-center font-extrabold text-sm">Manage</Link>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {circle.people.map((p, i) => {
            const r = ROLES[p.role]
            return (
              <Card key={p.id} tone={r?.tone || 'lilac'} i={i} className="flex flex-col gap-2 !p-4">
                <Avatar id={p.id} size={50} ring className="!bg-white/70" />
                <div className="font-black text-lg leading-tight">{p.name.replace(/ \(.*\)/, '')}{p.id === me && ' (you)'}</div>
                <Badge tone="glass" className="self-start">{r?.label || p.role}</Badge>
              </Card>
            )
          })}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-black">What each role can see</h2>
        {Object.entries(ROLES).map(([key, r], i) => (
          <Card key={key} i={i} className={key === role ? 'ring-4 ring-solid' : ''}>
            <div className="flex items-center gap-2 mb-1"><Badge tone="brand">{r.label}</Badge>{key === role && <span className="font-extrabold text-sm">your role</span>}</div>
            <ul className="list-disc ml-5 text-sm font-semibold text-fg-soft">{r.can.map((c) => <li key={c}>{c}</li>)}</ul>
          </Card>
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-black">Doctor link</h2>
        <Card tone="ink" className="flex flex-col gap-3">
          <div className="flex items-center gap-3"><span className="w-12 h-12 rounded-full bg-lilac text-ink flex items-center justify-center"><LinkIcon /></span>
            <p className="text-sm font-semibold text-white/80 leading-snug">A read-only summary (medicines taken, readings, questions) that expires on its own.</p></div>
          {role === 'caretaker' ? <p className="text-sm font-bold text-white/70">Only family members can create doctor links.</p> : (
            <button disabled={busy} onClick={makeLink} className="press bg-mint text-ink font-extrabold rounded-full min-h-12 disabled:opacity-40">{link ? 'Make a new link' : 'Create 24-hour doctor link'}</button>
          )}
          {link && (
            <div className="bg-white/10 rounded-2xl p-3 break-all animate-pop">
              <a href={link.url} target="_blank" rel="noreferrer" className="text-lilac underline font-bold">{link.url}</a>
              <div className="text-sm text-white/70 mt-1 font-semibold">Expires {fmtDay(link.expires_at)} {fmtTime(link.expires_at)}</div>
              <button onClick={copy} className="press mt-3 bg-white text-[#15121f] font-extrabold rounded-full px-6 min-h-11 border-2 border-white">Copy link</button>
            </div>
          )}
          {msg && <p className="text-sm font-semibold text-white/80">{msg}</p>}
        </Card>
      </section>
    </div>
  )
}
