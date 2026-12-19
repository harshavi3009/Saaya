import { useEffect, useRef, useState } from 'react'
import * as api from '../shared/api.js'
import { Badge, Button, Card } from '../shared/ui'
import { useFamily } from './FamilyContext.jsx'
import { describeEvent, fmtTime } from './util.js'

const SUGGESTIONS = ['Did Ma take all her tablets today?', 'Who gave the last BP tablet?', 'Was anything missed this week?']

// "Based on" list: looks up the events the answer came from.
function Sources({ ids }) {
  const [open, setOpen] = useState(false)
  const [found, setFound] = useState(null)
  const toggle = async () => {
    setOpen(!open)
    if (found) return
    try {
      const all = await api.events({ limit: 200 })
      setFound(ids.map((id) => all.find((e) => e.id === id) || { id, type: 'unknown' }))
    } catch { setFound([]) }
  }
  if (!ids?.length) return null
  return (
    <div className="mt-2">
      <button onClick={toggle} className="text-sm text-brand-700 underline">Based on {ids.length} event{ids.length > 1 ? 's' : ''} {open ? '▲' : '▼'}</button>
      {open && (
        <ul className="mt-1 text-sm text-sand-500 list-disc ml-5">
          {(found || []).map((e) => (
            <li key={e.id}>{e.type === 'unknown' ? `Event #${e.id}` : `${describeEvent(e)[1]} (${fmtTime(e.at)})`}</li>
          ))}
          {!found && <li>Loading…</li>}
        </ul>
      )}
    </div>
  )
}

export default function AskScreen() {
  const { me } = useFamily()
  const [chat, setChat] = useState([])
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const end = useRef()
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [chat, busy])

  const ask = async (text) => {
    const question = text.trim()
    if (!question || busy) return
    setQ(''); setBusy(true)
    setChat((c) => [...c, { from: 'me', text: question }])
    try {
      const r = await api.aiAsk(question, me)
      setChat((c) => [...c, { from: 'ai', text: r.answer, ids: r.source_event_ids, confidence: r.confidence, provider: r.provider }])
    } catch (e) {
      setChat((c) => [...c, { from: 'ai', error: true, text: `Sorry, I couldn't answer that (${e.message}).` }])
    }
    setBusy(false)
  }

  return (
    <div className="flex flex-col h-[calc(100vh-5rem)]">
      <div className="p-4 pb-2"><h1 className="text-2xl font-bold">Ask the care log</h1>
        <p className="text-sand-500 text-sm">Answers come only from what was recorded.</p></div>
      <div className="flex-1 overflow-y-auto px-4 flex flex-col gap-3">
        {chat.length === 0 && (
          <div className="flex flex-col gap-2 mt-2">
            {SUGGESTIONS.map((s) => <Button key={s} variant="secondary" className="text-left" onClick={() => ask(s)}>{s}</Button>)}
          </div>
        )}
        {chat.map((m, i) => m.from === 'me' ? (
          <div key={i} className="self-end max-w-[85%] bg-brand-600 text-white rounded-2xl rounded-br-sm px-4 py-2">{m.text}</div>
        ) : (
          <Card key={i} className={`self-start max-w-[92%] ${m.error ? 'border-danger' : ''}`}>
            <p>{m.text}</p>
            {!m.error && <div className="flex gap-2 mt-2">
              {m.confidence && <Badge tone={m.confidence === 'high' ? 'ok' : 'warn'}>{m.confidence} confidence</Badge>}
              {m.provider && <Badge>{m.provider}</Badge>}
            </div>}
            <Sources ids={m.ids} />
          </Card>
        ))}
        {busy && <Card className="self-start text-sand-500">Thinking…</Card>}
        <div ref={end} />
      </div>
      <form className="p-3 flex gap-2 border-t border-sand-200 bg-sand-50" onSubmit={(e) => { e.preventDefault(); ask(q) }}>
        <input className="flex-1 min-h-12 px-4 rounded-2xl border border-sand-200 bg-white" placeholder="Ask about Ma's day…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Button type="submit" disabled={busy || !q.trim()}>Send</Button>
      </form>
    </div>
  )
}
