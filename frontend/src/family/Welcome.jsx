import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import * as api from '../shared/api.js'
import { currentGroup, homeFor, saveGroup, savedGroups } from '../shared/person.js'

// "/" decides where this device goes: its last group (home or waiting room), or the welcome screen.
export function Start() {
  const cur = currentGroup()
  if (!cur) return <Navigate to="/welcome" replace />
  if (cur.status !== 'active') return <Navigate to="/waiting" replace />
  return <Navigate to={homeFor(cur.person?.role)} replace />
}

const Logo = () => (
  <div className="w-16 h-16 rounded-3xl bg-ink flex items-center justify-center mb-5">
    <svg viewBox="0 0 512 512" width="46" height="46"><circle cx="300" cy="236" r="148" fill="#b9a8f7" opacity="0.7" /><circle cx="256" cy="198" r="54" fill="#fff" /><path d="M148 372c0-62 48-104 108-104s108 42 108 104z" fill="#fff" /></svg>
  </div>
)

const field = 'w-full rounded-2xl bg-white border-2 border-line px-4 min-h-14 text-lg font-bold focus:border-ink outline-none'

// First open (or "Add another group" on the Profile): create a group (you become its admin) or join one with a code.
export default function Welcome() {
  const navigate = useNavigate()
  const [mode, setMode] = useState(null)     // null | 'create' | 'join'
  const [name, setName] = useState('')
  const [group, setGroup] = useState('')
  const [code, setCode] = useState('')
  const [demo, setDemo] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const hasGroups = savedGroups().length > 0

  const remember = (r, myName) => saveGroup({
    id: r.group.id, name: r.group.name, token: r.token, status: r.status, myName, person: r.person, group: r.group,
  })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      if (mode === 'create') {
        const r = await api.createGroup(group.trim() || `${name.trim()}'s family`, name.trim(), demo)
        remember(r, name.trim())
        navigate('/family/invite', { replace: true })   // show the invite code straight away
      } else {
        const r = await api.joinGroup(code.trim(), name.trim())
        remember(r, name.trim())
        navigate(r.status === 'active' ? homeFor(r.person.role) : '/waiting', { replace: true })
      }
    } catch (err) {
      setError(err.message || "Can't reach the server")
      setBusy(false)
    }
  }

  return (
    <main className="relative max-w-md mx-auto min-h-screen p-5 pb-10 overflow-hidden">
      <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-lilac animate-float" />
      <div className="absolute top-40 -left-10 w-24 h-24 rounded-full bg-sun/70 animate-float-slow" />
      <div className="relative pt-8 animate-fade-up">
        {hasGroups && <Link to="/profile" className="press inline-flex bg-white rounded-full px-4 py-2 font-extrabold text-sm shadow-sm mb-4">← Back to my group</Link>}
        <Logo />
        <h1 className="text-5xl font-black">Saaya</h1>
        <p className="text-ink-soft font-semibold mt-1">Always with Ma, even when we can't be.</p>
      </div>

      {!mode && (
        <div className="relative flex flex-col gap-3 mt-9">
          <h2 className="text-2xl font-black animate-fade-up" style={{ animationDelay: '120ms' }}>Get started</h2>
          <button onClick={() => setMode('create')} style={{ animationDelay: '200ms' }}
            className="press animate-fade-up text-left rounded-[1.75rem] p-5 bg-sun min-h-32 flex flex-col justify-between">
            <span className="text-4xl">🏡</span>
            <div><div className="text-2xl font-black">Create a group</div>
              <div className="text-sm font-bold text-ink-soft">For your family. You will be the admin and get an invite code.</div></div>
          </button>
          <button onClick={() => setMode('join')} style={{ animationDelay: '280ms' }}
            className="press animate-fade-up text-left rounded-[1.75rem] p-5 bg-sky min-h-32 flex flex-col justify-between">
            <span className="text-4xl">🔑</span>
            <div><div className="text-2xl font-black">Join a group</div>
              <div className="text-sm font-bold text-ink-soft">Type your name and the code from your group's admin.</div></div>
          </button>
        </div>
      )}

      {mode && (
        <form onSubmit={submit} className="relative flex flex-col gap-4 mt-8 animate-fade-up">
          <h2 className="text-2xl font-black">{mode === 'create' ? 'Create a group' : 'Join a group'}</h2>
          <label className="flex flex-col gap-1.5">
            <span className="font-extrabold">Your name</span>
            <input className={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required autoFocus placeholder="e.g. Rohan" />
          </label>
          {mode === 'create' ? (
            <>
              <label className="flex flex-col gap-1.5">
                <span className="font-extrabold">Group name</span>
                <input className={field} value={group} onChange={(e) => setGroup(e.target.value)} maxLength={60} placeholder={name ? `${name}'s family` : 'e.g. Sharma family'} />
              </label>
              <label className="flex items-center gap-3 bg-white rounded-2xl p-4 font-bold">
                <input type="checkbox" className="w-6 h-6 accent-ink" checked={demo} onChange={(e) => setDemo(e.target.checked)} />
                <span>Fill with the demo family (Ma, Priya, Amit, Meena, a week of history)</span>
              </label>
            </>
          ) : (
            <label className="flex flex-col gap-1.5">
              <span className="font-extrabold">Invite code</span>
              <input className={`${field} uppercase tracking-[0.3em] text-center text-2xl`} value={code}
                onChange={(e) => setCode(e.target.value)} maxLength={9} required placeholder="ABC-123" autoCapitalize="characters" />
            </label>
          )}
          {error && <p className="font-bold text-danger" role="alert">{error}</p>}
          <button disabled={busy || !name.trim() || (mode === 'join' && !code.trim())}
            className="press bg-ink text-white font-extrabold rounded-full min-h-14 text-lg disabled:opacity-40">
            {busy ? 'One moment…' : mode === 'create' ? 'Create and open' : 'Ask to join'}
          </button>
          <button type="button" onClick={() => { setMode(null); setError('') }} className="press font-extrabold text-ink-soft min-h-11">Back</button>
        </form>
      )}
    </main>
  )
}
