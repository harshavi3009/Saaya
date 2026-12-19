import { useEffect, useRef, useState } from 'react'
import * as api from '../shared/api.js'
import { Badge, Card, SendIcon, SparkIcon } from '../shared/ui'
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
      <button onClick={toggle} className="text-sm font-extrabold underline">Based on {ids.length} event{ids.length > 1 ? 's' : ''} {open ? '▲' : '▼'}</button>
      {open && (
        <ul className="mt-1 text-sm text-fg-soft list-disc ml-5">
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
    <div className="flex flex-col h-[calc(100vh-6.5rem)]">
      <div className="p-5 pb-2 animate-fade-up">
        <h1 className="text-3xl font-black">Ask the care log</h1>
        <p className="text-muted font-semibold text-sm">Answers come only from what was recorded.</p>
      </div>
      <div className="flex-1 overflow-y-auto px-5 flex flex-col gap-3 scrollbar-none">
        {chat.length === 0 && (
          <div className="flex flex-col gap-2.5 mt-2">
            {SUGGESTIONS.map((s, i) => (
              <button key={s} onClick={() => ask(s)} style={{ animationDelay: `${i * 90}ms` }}
                className={`press animate-fade-up text-left rounded-[1.5rem] p-4 font-extrabold text-lg ${['bg-sun', 'bg-sky', 'bg-rose'][i % 3]}`}>{s}</button>
            ))}
          </div>
        )}
        {chat.map((m, i) => m.from === 'me' ? (
          <div key={i} className="self-end max-w-[85%] bg-solid text-on-solid rounded-[1.5rem] rounded-br-md px-5 py-3 font-bold animate-pop">{m.text}</div>
        ) : (
          <div key={i} className="self-start max-w-[92%] flex gap-2 animate-pop">
            <span className="w-9 h-9 rounded-full bg-lilac flex items-center justify-center shrink-0"><SparkIcon size={20} /></span>
            <Card tone={m.error ? 'rose' : 'white'} className="!p-4 !rounded-[1.5rem] rounded-tl-md">
              <p className="font-semibold leading-snug">{m.text}</p>
              {!m.error && <div className="flex gap-2 mt-2 flex-wrap">
                {m.confidence && <Badge tone={m.confidence === 'high' ? 'ok' : 'warn'}>{m.confidence} confidence</Badge>}
                {m.provider && <Badge>{m.provider}</Badge>}
              </div>}
              <Sources ids={m.ids} />
            </Card>
          </div>
        ))}
        {busy && (
          <div className="self-start flex gap-1.5 bg-surface rounded-full px-4 py-3 shadow-sm" role="status" aria-label="Thinking">
            {[0, 1, 2].map((d) => <span key={d} className="w-2.5 h-2.5 rounded-full bg-lilac animate-float" style={{ animationDelay: `${d * 150}ms`, animationDuration: '1s' }} />)}
          </div>
        )}
        <div ref={end} />
      </div>
      <form className="px-4 pt-3 pb-1 flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(q) }}>
        <input className="flex-1 min-h-14 px-5 rounded-full bg-surface border-2 border-line font-semibold outline-none focus:border-solid" placeholder="Ask about Ma's day…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="submit" disabled={busy || !q.trim()} aria-label="Send" className="press w-14 h-14 rounded-full bg-solid text-on-solid flex items-center justify-center disabled:opacity-40"><SendIcon /></button>
      </form>
    </div>
  )
}
