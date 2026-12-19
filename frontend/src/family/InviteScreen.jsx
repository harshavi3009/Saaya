import { useState } from 'react'
import { Link } from 'react-router-dom'
import { currentGroup, getRole } from '../shared/person.js'
import { Card } from '../shared/ui'

// "Invite your family": shown right after creating a group, and from More > Invite family (admin only).
export default function InviteScreen() {
  const g = currentGroup()
  const code = g?.group?.code
  const [msg, setMsg] = useState('')
  const text = `Join our care group "${g?.name}" on Saaya: open ${location.origin} → Join a group → type your name and the code ${code}`
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); setMsg('Copied') } catch { setMsg('Press and hold the code to copy it') } }
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ text }) } catch { /* closed */ } } else copy(text)
  }

  if (getRole() !== 'admin' || !code) {
    return (
      <div className="p-5 flex flex-col gap-4">
        <h1 className="text-3xl font-black">Invite family</h1>
        <p className="font-bold text-fg-soft">Only the group admin can see the invite code. Ask them to share it.</p>
        <Link to="/family/today" className="press bg-solid text-on-solid font-extrabold rounded-full min-h-12 flex items-center justify-center">Go to Today</Link>
      </div>
    )
  }
  return (
    <div className="p-5 flex flex-col gap-5">
      <div className="animate-fade-up">
        <h1 className="text-3xl font-black">Invite your family</h1>
        <p className="font-semibold text-fg-soft mt-1">Send this code to everyone who helps look after Ma.</p>
      </div>
      <Card tone="ink" className="flex flex-col items-center gap-4 text-center animate-pop">
        <div className="text-sm font-extrabold text-white/70">INVITE CODE FOR {g.name.toUpperCase()}</div>
        <div className="text-5xl font-black tracking-[0.2em] text-white select-all">{code}</div>
        <div className="flex gap-2">
          <button className="press bg-mint text-ink font-extrabold rounded-full px-6 min-h-12" onClick={share}>Share</button>
          <button className="press bg-white text-ink font-extrabold rounded-full px-6 min-h-12" onClick={() => copy(code)}>Copy code</button>
        </div>
        {msg && <p className="text-sm font-bold text-white/80" role="status">{msg}</p>}
      </Card>
      <Card tone="lilacSoft" className="flex flex-col gap-2">
        <div className="font-black text-lg">How they join</div>
        <ol className="list-decimal ml-5 font-semibold text-fg-soft flex flex-col gap-1">
          <li>Open Saaya on their phone and tap <b>Join a group</b>.</li>
          <li>Type their name and this code.</li>
          <li>You get a request here. Choose <b>Member</b>, <b>Caretaker</b> or <b>Elder</b> (Ma's own phone).</li>
        </ol>
        <p className="text-sm font-bold text-muted">The code is also on More → Invite family and on your Profile.</p>
      </Card>
      <Link to="/family/today" className="press bg-solid text-on-solid font-extrabold rounded-full min-h-14 flex items-center justify-center text-lg">Go to Today</Link>
    </div>
  )
}
