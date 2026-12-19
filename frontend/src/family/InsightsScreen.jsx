import { useCallback, useEffect, useState } from 'react'
import * as api from '../shared/api.js'
import { Avatar, BackLink, Badge, Button, Card, Glyph, Spinner } from '../shared/ui'
import { useFamily } from './FamilyContext.jsx'
import { fmtDay, fmtTime, nameOf } from './util.js'

// Each block loads on its own, so one failing AI call doesn't blank the page.
function useBlock(fn) {
  const [s, setS] = useState({ loading: true })
  const load = useCallback(() => {
    setS({ loading: true })
    fn().then((data) => setS({ data })).catch((e) => setS({ error: e.message }))
  }, [])
  useEffect(load, [load])
  return [s, load]
}

function Block({ title, state, retry, children }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-black">{title}</h2>
      {state.loading ? <Spinner label="Thinking…" /> : state.error ? (
        <Card tone="rose" className="text-sm font-semibold">The AI isn't available right now. Everything else still works. <button className="underline font-extrabold" onClick={retry}>Try again</button></Card>
      ) : children(state.data)}
    </section>
  )
}

const BAR = { ma: 'bg-rose', rohan: 'bg-sun', priya: 'bg-sky', amit: 'bg-lilac', meena: 'bg-mint' }

export default function InsightsScreen() {
  const { me } = useFamily()
  const [digest, rDigest] = useBlock(() => api.aiDigest())
  const [gaps, rGaps] = useBlock(() => api.aiGaps(7))
  const [patterns, rPat] = useBlock(() => api.aiPatterns())
  const [load, rLoad] = useBlock(() => api.aiWorkload(7))
  const [assigned, setAssigned] = useState({})
  const [err, setErr] = useState('')

  // The contract has no "create shift" endpoint, so Assign creates a cover task for the suggested person.
  const assign = async (g, i) => {
    setErr('')
    try {
      await api.createTask({ title: `Cover: ${g.message}`.slice(0, 80), kind: 'chore', due_at: g.start, repeat: 'none',
        assignee_id: g.suggested_person_id, notes: g.message, source: 'ai', created_by: me })
      setAssigned((a) => ({ ...a, [i]: true }))
    } catch (e) { setErr(e.message) }
  }

  return (
    <div className="p-5 flex flex-col gap-6">
      <div className="animate-fade-up"><BackLink to="/family/more" /><h1 className="text-3xl font-black mt-2">Insights</h1></div>
      {err && <p className="text-danger text-sm font-semibold">{err}</p>}

      <Block title="Today's digest" state={digest} retry={rDigest}>{(d) => (
        <Card tone="lilac">
          <p className="text-lg font-bold leading-snug">{d.text}</p>
          <div className="grid grid-cols-3 gap-2 mt-4">
            {[['Done', d.stats.done, 'bg-mint'], ['Missed', d.stats.missed, 'bg-rose'], ['Pending', d.stats.pending, 'bg-white/70']].map(([l, n, c]) => (
              <div key={l} className={`${c} rounded-2xl py-3 text-center`}><div className="text-3xl font-black">{n}</div><div className="text-xs font-extrabold text-ink-soft">{l}</div></div>
            ))}
          </div>
        </Card>)}</Block>

      <Block title="Gaps in the roster" state={gaps} retry={rGaps}>{(d) => (
        <div className="flex flex-col gap-3">
          {d.gaps.length === 0 && d.clashes.length === 0 && <Card tone="mint" className="font-extrabold">No gaps or clashes this week</Card>}
          {d.gaps.map((g, i) => (
            <Card key={i} tone="sun" i={i}>
              <div className="font-black text-lg leading-snug">{g.message}</div>
              <div className="text-sm font-bold text-ink-soft">{fmtDay(g.start)} · {fmtTime(g.start)}–{fmtTime(g.end)}</div>
              {assigned[i] ? <p className="font-black mt-3 animate-pop">Assigned to {nameOf(g.suggested_person_id)}</p>
                : g.suggested_person_id && <Button className="mt-3" onClick={() => assign(g, i)}>Assign to {nameOf(g.suggested_person_id)}</Button>}
            </Card>
          ))}
          {d.clashes.map((c, i) => <Card key={'c' + i} tone="sun" className="font-bold"><span className="inline-flex items-center gap-2"><Glyph name="alert" size={18} /> {c.message}</span></Card>)}
        </div>)}</Block>

      <Block title="Patterns" state={patterns} retry={rPat}>{(d) => (
        d.items.length === 0 ? <Card className="text-muted font-semibold">No patterns yet. Check back after a few days of data.</Card> :
        <div className="flex flex-col gap-3">
          {d.items.map((p, i) => <Card key={i} tone={p.severity === 'watch' ? 'rose' : 'sky'} i={i} className="flex gap-3 items-start">
            <Badge tone="glass">{p.severity}</Badge><span className="font-bold leading-snug">{p.message}</span></Card>)}
        </div>)}</Block>

      <Block title="Who's doing the care" state={load} retry={rLoad}>{(d) => (
        <Card>
          <div className="flex flex-col gap-4">
            {d.people.map((p) => (
              <div key={p.id} className="flex items-center gap-3">
                <Avatar id={p.id} size={40} />
                <div className="flex-1">
                  <div className="flex justify-between text-sm font-extrabold"><span>{p.name}</span><span className="text-muted">{p.done} tasks · {Math.round(p.share * 100)}%</span></div>
                  <div className="h-4 rounded-full bg-page overflow-hidden mt-1"><div className={`h-full rounded-full bar-grow ${BAR[p.id] || 'bg-lilac'}`} style={{ width: `${Math.round(p.share * 100)}%` }} /></div>
                </div>
              </div>
            ))}
          </div>
          {d.suggestion && <p className="mt-4 font-bold bg-lilac-soft rounded-2xl p-4 leading-snug"><span className="inline-flex items-start gap-2"><Glyph name="bulb" size={20} className="shrink-0 mt-0.5 text-lilac" /> {d.suggestion}</span></p>}
        </Card>)}</Block>
    </div>
  )
}
