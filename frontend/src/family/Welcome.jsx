import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import * as api from '../shared/api.js'
import { currentGroup, homeFor, saveGroup, savedGroups } from '../shared/person.js'
import { Ambient, Glyph, ThemeToggle, Wordmark } from '../shared/ui'
import useNight from '../shared/useNight.js'

// "/" decides where this device goes: its last group (home or waiting room), or the welcome screen.
export function Start() {
  const cur = currentGroup()
  if (!cur) return <Navigate to="/welcome" replace />
  if (cur.status !== 'active') return <Navigate to="/waiting" replace />
  return <Navigate to={homeFor(cur.person?.role)} replace />
}

const field = 'w-full rounded-2xl bg-surface text-fg border-2 border-line px-4 min-h-14 text-lg font-bold focus:border-lilac outline-none'

// First open (or "Add another group" on the Profile): create a group (you become its admin) or join one with a code.
export default function Welcome() {
  useNight()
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
    <main className="relative max-w-xl mx-auto min-h-screen px-5 pt-8 pb-12">
      <Ambient />
      <div className="absolute top-5 right-5 z-10"><ThemeToggle /></div>
      <header className="relative pt-10 pb-2">
        {hasGroups && <Link to="/profile" className="press inline-flex bg-surface border border-line rounded-full px-4 py-2 font-extrabold text-sm mb-5">← Back to my group</Link>}
        <div><Wordmark size={56} /></div>
        <p className="mt-5 font-display text-2xl sm:text-3xl font-extrabold leading-tight max-w-sm animate-fade-up" style={{ animationDelay: '700ms' }}>
          Always with Ma, <span className="text-lilac">even when we can't be.</span>
        </p>
        <p className="mt-3 text-muted font-semibold animate-fade-up" style={{ animationDelay: '850ms' }}>Medicines, shifts and safety, shared by the whole family.</p>
      </header>

      {!mode && (
        <div className="relative flex flex-col gap-3 mt-9">
          <div className="flex items-center gap-3 animate-fade-up" style={{ animationDelay: '950ms' }}>
            <h2 className="text-sm font-extrabold tracking-[.18em] text-muted">GET STARTED</h2>
            <span className="flex-1 h-px bg-line" />
          </div>
          <button onClick={() => setMode('create')} style={{ animationDelay: '1000ms' }}
            className="group press animate-fade-up relative overflow-hidden text-left text-ink rounded-[2rem] p-5 bg-sun min-h-36 flex flex-col justify-between gap-3">
            <span className="absolute -right-6 -bottom-8 w-28 h-28 rounded-full bg-white/25 transition-transform duration-500 group-hover:scale-150" />
            <span className="relative w-14 h-14 rounded-2xl bg-ink/90 text-sun flex items-center justify-center"><Glyph name="heart" size={30} /></span>
            <div className="relative"><div className="font-display text-3xl font-extrabold leading-none">Create a group</div>
              <div className="text-sm font-bold text-ink/65 mt-1.5">For your family. You will be the admin and get an invite code.</div></div>
          </button>
          <button onClick={() => setMode('join')} style={{ animationDelay: '1090ms' }}
            className="group press animate-fade-up relative overflow-hidden text-left text-ink rounded-[2rem] p-5 bg-sky min-h-36 flex flex-col justify-between gap-3">
            <span className="absolute -right-6 -bottom-8 w-28 h-28 rounded-full bg-white/25 transition-transform duration-500 group-hover:scale-150" />
            <span className="relative w-14 h-14 rounded-2xl bg-ink/90 text-sky flex items-center justify-center"><Glyph name="link" size={30} /></span>
            <div className="relative"><div className="font-display text-3xl font-extrabold leading-none">Join a group</div>
              <div className="text-sm font-bold text-ink/65 mt-1.5">Type your name and the code from your group's admin.</div></div>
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
              <label className="flex items-center gap-3 bg-surface border border-line rounded-2xl p-4 font-bold">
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
            className="press bg-solid text-on-solid font-extrabold rounded-full min-h-14 text-lg disabled:opacity-40">
            {busy ? 'One moment…' : mode === 'create' ? 'Create and open' : 'Ask to join'}
          </button>
          <button type="button" onClick={() => { setMode(null); setError('') }} className="press font-extrabold text-fg-soft min-h-11">Back</button>
        </form>
      )}
    </main>
  )
}
