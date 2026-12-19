import { useCallback, useEffect, useState } from 'react'
import * as api from '../shared/api.js'
import { useLive } from '../shared/live.js'
import { Avatar, BigButton, Card, Glyph } from '../shared/ui'
import { useFamily } from './FamilyContext.jsx'
import { nameOf } from './util.js'

const Section = ({ icon, title, items }) =>
  items?.length ? (
    <div className="mt-3">
      <div className="font-extrabold text-sm flex items-center gap-1.5"><Glyph name={icon} size={16} /> {title}</div>
      <ul className="text-sm text-white/75 list-disc ml-5 font-medium">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </div>
  ) : null

// Waiting/overdue handover addressed to me: AI summary + big "I've got it".
export default function HandoverCard() {
  const { me } = useFamily()
  const [list, setList] = useState([])
  const [busy, setBusy] = useState(false)
  const [thanks, setThanks] = useState(false)
  const [more, setMore] = useState(false)

  // Both `waiting` and `overdue` still need a tap (overdue = nobody confirmed in time).
  const load = useCallback(() => {
    api.handovers().then((l) => setList(l.filter((h) => h.status === 'waiting' || h.status === 'overdue'))).catch(() => {})
  }, [])
  useEffect(load, [load])
  useLive((m) => { if (m.kind === 'handover') load() })

  const mine = list.find((h) => h.to_id === me) // newest first from the server
  const ack = async () => {
    setBusy(true)
    try { await api.ackHandover(mine.id, me); setThanks(true); load(); setTimeout(() => setThanks(false), 4000) } catch { /* card stays */ }
    setBusy(false)
  }

  if (thanks) return <Card tone="mint" className="text-center font-black text-xl animate-pop">You're in charge now</Card>
  if (!mine) return null
  const s = mine.summary
  const overdue = mine.status === 'overdue'
  return (
    <Card tone="ink" className={overdue ? 'ring-4 ring-danger' : ''}>
      <div className="flex items-center gap-2">
        <Avatar id={mine.from_id} size={34} />
        <div className="text-sm font-extrabold text-lilac">
          Handover from {nameOf(mine.from_id)}{overdue && <span className="text-rose"> · overdue, please confirm</span>}
        </div>
      </div>
      <p className={`mt-3 text-lg font-bold leading-snug ${more ? '' : 'line-clamp-2'}`}>{s.text}</p>
      <div className="flex gap-2 mt-3 flex-wrap">
        {[['checkCircle', s.done], ['xCircle', s.missed], ['hourglass', s.pending], ['calendar', s.upcoming]].map(([ic, l]) => l?.length > 0 && (
          <span key={ic} className="bg-white/15 rounded-full px-3 py-1 text-sm font-extrabold inline-flex items-center gap-1.5"><Glyph name={ic} size={16} /> {l.length}</span>
        ))}
        <button onClick={() => setMore(!more)} className="press ml-auto text-sm font-extrabold text-lilac underline">{more ? 'Hide' : 'Details'}</button>
      </div>
      {more && <div className="animate-fade-up">
        <Section icon="checkCircle" title="Done" items={s.done} />
        <Section icon="xCircle" title="Missed" items={s.missed} />
        <Section icon="hourglass" title="Still pending" items={s.pending} />
        <Section icon="calendar" title="Coming up" items={s.upcoming} />
      </div>}
      <BigButton variant="ok" className="mt-4" disabled={busy} onClick={ack}>I've got it</BigButton>
    </Card>
  )
}
