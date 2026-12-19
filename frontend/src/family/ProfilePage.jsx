import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import * as api from '../shared/api.js'
import { useLive } from '../shared/live.js'
import {
  PEOPLE, ROLE_LABEL, currentGroup, getPerson, getRole, homeFor, removeGroup, savedGroups, setCurrent, updateCurrent,
} from '../shared/person.js'
import { Ambient, Avatar, Badge, Card, Glyph, ThemeToggle } from '../shared/ui'
import useNight from '../shared/useNight.js'

const pill = 'press rounded-full font-extrabold px-4 min-h-10 text-sm'
const copy = async (text, done) => { try { await navigator.clipboard.writeText(text); done('Copied') } catch { done('Press and hold to copy') } }

// Profile: who you are in this group (the role is set by the admin), your groups on this device,
// and for the admin: invite code, join requests, people + roles, band key, security log.
export default function ProfilePage() {
  useNight()
  const navigate = useNavigate()
  const cur = currentGroup()
  const me = getPerson()
  const role = getRole()
  const admin = role === 'admin'
  const [note, setNote] = useState('')
  const [leaving, setLeaving] = useState(false)
  const mine = PEOPLE.find((p) => p.id === me)

  const leave = async () => {
    try {
      await api.leaveGroup()
      removeGroup(cur.id)
      location.assign('/')
    } catch (e) { setNote(e.message); setLeaving(false) }
  }

  return (
    <main className="relative max-w-md lg:max-w-2xl mx-auto min-h-screen p-5 pb-12 flex flex-col gap-6">
      <Ambient />
      <div className="animate-fade-up flex items-start justify-between">
        <div>
        <Link to={homeFor(role)} className="press inline-flex bg-surface border border-line rounded-full px-4 py-2 font-extrabold text-sm">← Back</Link>
        <h1 className="text-3xl font-black mt-3">Profile</h1>
        </div>
        <ThemeToggle />
      </div>

      <Card tone="sky" className="flex items-center gap-4">
        <Avatar id={me} size={64} ring className="!bg-white/70" />
        <div className="flex-1 min-w-0">
          <div className="text-2xl font-black truncate">{mine?.name || cur?.myName}</div>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <Badge tone="brand">{ROLE_LABEL[role] || role}</Badge>
            <span className="font-bold text-ink-soft truncate">in {cur?.name}</span>
          </div>
          <p className="text-xs font-bold text-ink-soft mt-1">Your role is set by the group admin.</p>
        </div>
      </Card>

      {admin && <AdminPanel group={cur?.group} onNote={setNote} />}

      {role !== 'caretaker' && (
        <Link to={`/emergency/${cur?.id}`} className="contents">
          <Card tone="rose" onClick={() => {}} className="flex items-center gap-3">
            <span className="w-12 h-12 rounded-2xl bg-ink/90 text-rose flex items-center justify-center"><Glyph name="lifebuoy" size={26} /></span>
            <div><div className="font-black text-lg">Emergency card</div>
              <div className="text-sm font-bold text-ink-soft">Ma's details + a QR code for responders</div></div>
          </Card>
        </Link>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-black">Your groups on this device</h2>
        {savedGroups().map((g) => (
          <div key={g.id} className={`bg-surface border border-line rounded-2xl p-4 flex items-center gap-3 ${g.id === cur?.id ? 'ring-4 ring-solid' : ''}`}>
            <div className="flex-1 min-w-0">
              <div className="font-black truncate">{g.name}</div>
              <div className="text-sm font-bold text-muted">
                {g.status === 'active' ? (ROLE_LABEL[g.person?.role] || '') : g.status === 'pending' ? 'Waiting for the admin' : 'Not accepted'}
              </div>
            </div>
            {g.id === cur?.id ? <span className="font-extrabold text-sm">Open now</span> : (
              <button className={`${pill} bg-solid text-on-solid`} onClick={() => { setCurrent(g.id); location.assign('/') }}>Open</button>
            )}
          </div>
        ))}
        <button className={`${pill} bg-lilac-soft text-fg min-h-12`} onClick={() => navigate('/welcome')}>+ Create or join another group</button>
      </section>

      <section className="flex flex-col gap-2">
        {!leaving ? (
          <button className={`${pill} bg-surface border border-line text-danger min-h-12`} onClick={() => setLeaving(true)}>Leave {cur?.name} on this device</button>
        ) : (
          <div className="bg-surface border border-line rounded-2xl p-4 flex flex-col gap-3 animate-pop">
            <p className="font-bold">Leave {cur?.name}? To come back you'll need the invite code and the admin's OK again.</p>
            <div className="flex gap-2">
              <button className={`${pill} bg-danger text-white flex-1 min-h-12`} onClick={leave}>Leave</button>
              <button className={`${pill} bg-lilac-soft text-fg flex-1 min-h-12`} onClick={() => setLeaving(false)}>Stay</button>
            </div>
          </div>
        )}
        {note && <p className="text-sm font-bold text-fg-soft text-center" role="status">{note}</p>}
      </section>
    </main>
  )
}

function AdminPanel({ group, onNote }) {
  const [requests, setRequests] = useState([])
  const [people, setPeople] = useState([])
  const [code, setCode] = useState(group?.code)
  const [msg, setMsg] = useState('')
  const me = getPerson()

  const load = useCallback(() => {
    api.joinRequests().then(setRequests).catch(() => {})
    api.members().then(setPeople).catch(() => {})
  }, [])
  useEffect(load, [load])
  useLive((m) => { if (m.kind === 'join_request' || m.kind === 'circle') load() })

  const act = (fn) => async () => {
    setMsg('')
    try { await fn(); load() } catch (e) { setMsg(e.message) }
  }
  const share = async () => {
    const text = `Join our care group "${group?.name}" on Saaya: open ${location.origin} → Join a group → code ${code}`
    if (navigator.share) { try { await navigator.share({ text }) } catch { /* closed */ } } else copy(text, setMsg)
  }
  const newCode = act(async () => {
    const g = await api.newInviteCode()
    setCode(g.code)
    updateCurrent({ group: g })
  })

  return (
    <>
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-black">Invite code</h2>
        <Card tone="ink" className="flex flex-col gap-3 items-center text-center">
          <p className="text-sm font-bold text-white/70">Family members type this on "Join a group". You decide their role.</p>
          <div className="text-4xl font-black tracking-[0.25em] text-white select-all">{code}</div>
          <div className="flex gap-2 flex-wrap justify-center">
            <button className={`${pill} bg-mint text-ink`} onClick={share}>Share</button>
            <button className={`${pill} bg-white text-ink`} onClick={() => copy(code, setMsg)}>Copy</button>
            <button className={`${pill} bg-white/15 text-white`} onClick={newCode}>New code</button>
          </div>
        </Card>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-black">Join requests {requests.length > 0 && <Badge tone="danger">{requests.length}</Badge>}</h2>
        {requests.length === 0 ? <p className="font-bold text-muted">Nobody is waiting.</p> : requests.map((r) => (
          <div key={r.id} className="bg-surface border border-line rounded-2xl p-4 flex flex-col gap-3 animate-pop">
            <div className="flex items-center gap-3">
              <Avatar id={r.name.toLowerCase()} size={44} />
              <div className="flex-1"><div className="font-black text-lg">{r.name}</div><div className="text-sm font-bold text-muted">wants to join · choose a role</div></div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {['member', 'caretaker', 'elder'].map((role) => (
                <button key={role} className={`${pill} bg-lilac-soft text-fg min-h-12`} onClick={act(() => api.approveJoin(r.id, role))}>{ROLE_LABEL[role]}</button>
              ))}
            </div>
            <button className={`${pill} bg-surface border-2 border-line text-danger`} onClick={act(() => api.rejectJoin(r.id))}>Decline</button>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-black">People</h2>
        {people.map((p) => (
          <div key={p.id} className="bg-surface border border-line rounded-2xl p-3 flex items-center gap-3">
            <Avatar id={p.id} size={44} />
            <div className="flex-1 min-w-0">
              <div className="font-black truncate">{p.name.replace(/ \(.*\)/, '')}{p.id === me && ' (you)'}</div>
              <div className="text-xs font-bold text-muted">{p.devices ? `${p.devices} device${p.devices > 1 ? 's' : ''}` : 'demo person, no device yet'}</div>
            </div>
            {p.role === 'elder' || p.id === me ? <Badge tone="brand">{ROLE_LABEL[p.role]}</Badge> : (
              <>
                <select value={p.role} onChange={(e) => act(() => api.changeRole(p.id, e.target.value))()}
                  className="rounded-full bg-lilac-soft text-fg font-extrabold text-sm px-3 min-h-10" aria-label={`Role of ${p.name}`}>
                  {['admin', 'member', 'caretaker'].map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                </select>
                <button className="press w-10 h-10 rounded-full bg-surface border-2 border-line text-danger font-black" aria-label={`Remove ${p.name}`}
                  onClick={() => { if (confirm(`Remove ${p.name.replace(/ \(.*\)/, '')} from the group?`)) act(() => api.removeMember(p.id))() }}>×</button>
              </>
            )}
          </div>
        ))}
        {msg && <p className="text-sm font-bold text-fg-soft" role="status">{msg}</p>}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-black">Band</h2>
        <p className="text-sm font-semibold text-fg-soft">To connect a band to this group, put this key in the band's secrets.h as BAND_KEY.</p>
        <div className="bg-surface border border-line rounded-2xl p-3 flex items-center gap-2">
          <code className="flex-1 font-bold break-all">{group?.band_key}</code>
          <button className={`${pill} bg-lilac-soft text-fg`} onClick={() => copy(group?.band_key || '', onNote)}>Copy</button>
        </div>
      </section>

      <SecurityLog />
    </>
  )
}

// Security log: joins, approvals, role changes, emergency card / doctor link views (admin only).
const ACTION = {
  'group.created': 'created the group', 'join.requested': 'Join request', 'join.approved': 'accepted',
  'join.rejected': 'declined', 'role.changed': 'changed a role', 'member.removed': 'removed', 'device.left': 'left on a device',
  'code.changed': 'made a new invite code', 'emergency.viewed': 'Emergency card opened',
  'doctor_link.created': 'made a doctor link', 'doctor_link.viewed': 'Doctor link opened',
}
function SecurityLog() {
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  const load = () => api.auditLog(30).then(setRows).catch((e) => setErr(e.message))
  const nameOf = (id) => PEOPLE.find((p) => p.id === id)?.name || id
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-black">Security log</h2>
        <button className={`${pill} bg-lilac-soft text-fg`} onClick={load}>{rows ? 'Refresh' : 'Show'}</button>
      </div>
      {err && <p className="text-sm font-bold text-danger">{err}</p>}
      {rows && (rows.length === 0 ? <p className="text-sm font-bold text-muted">Nothing yet.</p> : (
        <ul className="bg-surface border border-line rounded-3xl divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id} className="px-4 py-3 text-sm">
              <div className="font-extrabold">{r.actor_id ? `${nameOf(r.actor_id)} ` : ''}{ACTION[r.action] || r.action}</div>
              <div className="text-muted font-semibold">{r.at.replace('T', ' ').slice(0, 16)}{r.detail ? ` · ${r.detail}` : ''}{r.ip ? ` · ${r.ip}` : ''}</div>
            </li>
          ))}
        </ul>
      ))}
    </section>
  )
}
