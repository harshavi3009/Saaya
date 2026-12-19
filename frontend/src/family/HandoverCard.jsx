import { useCallback, useEffect, useState } from 'react'
import * as api from '../shared/api.js'
import { useLive } from '../shared/live.js'
import { BigButton, Card } from '../shared/ui'
import { useFamily } from './FamilyContext.jsx'
import { nameOf } from './util.js'

const Section = ({ icon, title, items }) =>
  items?.length ? (
    <div className="mt-2">
      <div className="font-semibold text-sm">{icon} {title}</div>
      <ul className="text-sm text-sand-500 list-disc ml-5">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </div>
  ) : null

// Waiting handover addressed to me: AI summary + big "I've got it" (H6).
export default function HandoverCard() {
  const { me } = useFamily()
  const [list, setList] = useState([])
  const [busy, setBusy] = useState(false)
  const [thanks, setThanks] = useState(false)

  // Both `waiting` and `overdue` still need a tap (overdue = nobody confirmed in time).
  const load = useCallback(() => {
    api.handovers().then((l) => setList(l.filter((h) => h.status === 'waiting' || h.status === 'overdue'))).catch(() => {})
  }, [])
  useEffect(load, [load])
  useLive((m) => { if (m.kind === 'handover') load() })

  const mine = list.find((h) => h.to_id === me)  // newest first from the server
  const ack = async () => {
    setBusy(true)
    try { await api.ackHandover(mine.id, me); setThanks(true); load(); setTimeout(() => setThanks(false), 4000) } catch { /* shown via no change */ }
    setBusy(false)
  }

  if (thanks) return <Card className="bg-green-50 border-ok text-ok font-semibold text-center">Handover accepted. You're in charge now ✓</Card>
  if (!mine) return null
  const s = mine.summary
  return (
    <Card className={`border-2 ${mine.status === 'overdue' ? 'border-danger' : 'border-brand-600'}`}>
      <div className={`text-sm font-semibold ${mine.status === 'overdue' ? 'text-danger' : 'text-brand-700'}`}>
        📋 Handover from {nameOf(mine.from_id)}{mine.status === 'overdue' && ' · overdue, please confirm'}
      </div>
      <p className="mt-1">{s.text}</p>
      <Section icon="✅" title="Done" items={s.done} />
      <Section icon="❌" title="Missed" items={s.missed} />
      <Section icon="⏳" title="Still pending" items={s.pending} />
      <Section icon="🔜" title="Coming up" items={s.upcoming} />
      <BigButton className="mt-4" disabled={busy} onClick={ack}>I've got it</BigButton>
    </Card>
  )
}
