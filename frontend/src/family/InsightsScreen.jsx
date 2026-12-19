import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import * as api from '../shared/api.js'
import { Badge, Button, Card, Spinner } from '../shared/ui'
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
    <section>
      <h2 className="font-semibold mb-2">{title}</h2>
      {state.loading ? <Spinner label="Thinking…" /> : state.error ? (
        <Card className="border-danger text-sm">The AI isn't available right now. Everything else still works. <button className="underline font-medium" onClick={retry}>Try again</button></Card>
      ) : children(state.data)}
    </section>
  )
}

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
    <div className="p-4 flex flex-col gap-5">
      <div><Link to="/family/more" className="text-brand-700">← More</Link><h1 className="text-2xl font-bold">Insights</h1></div>
      {err && <p className="text-danger text-sm">{err}</p>}

      <Block title="📰 Today's digest" state={digest} retry={rDigest}>{(d) => (
        <Card>
          <p>{d.text}</p>
          <div className="flex gap-2 mt-3">
            <Badge tone="ok">{d.stats.done} done</Badge><Badge tone="danger">{d.stats.missed} missed</Badge><Badge>{d.stats.pending} pending</Badge>
          </div>
        </Card>)}</Block>

      <Block title="🕳️ Gaps in the roster" state={gaps} retry={rGaps}>{(d) => (
        <div className="flex flex-col gap-2">
          {d.gaps.length === 0 && d.clashes.length === 0 && <Card className="text-ok">No gaps or clashes this week 🎉</Card>}
          {d.gaps.map((g, i) => (
            <Card key={i} className="border-warn">
              <div className="font-medium">{g.message}</div>
              <div className="text-sm text-sand-500">{fmtDay(g.start)} · {fmtTime(g.start)}–{fmtTime(g.end)}</div>
              {assigned[i] ? <p className="text-ok font-semibold mt-2">Assigned to {nameOf(g.suggested_person_id)} ✓</p>
                : g.suggested_person_id && <Button className="mt-2" onClick={() => assign(g, i)}>Assign to {nameOf(g.suggested_person_id)}</Button>}
            </Card>
          ))}
          {d.clashes.map((c, i) => <Card key={'c' + i} className="border-warn">⚠️ {c.message}</Card>)}
        </div>)}</Block>

      <Block title="🔍 Patterns" state={patterns} retry={rPat}>{(d) => (
        d.items.length === 0 ? <Card className="text-sand-500">No patterns yet. Check back after a few days of data.</Card> :
        <div className="flex flex-col gap-2">
          {d.items.map((p, i) => <Card key={i} className="flex gap-3 items-start">
            <Badge tone={p.severity === 'watch' ? 'warn' : 'brand'}>{p.severity}</Badge><span>{p.message}</span></Card>)}
        </div>)}</Block>

      <Block title="⚖️ Who's doing the care" state={load} retry={rLoad}>{(d) => (
        <Card>
          <div className="flex flex-col gap-3">
            {d.people.map((p) => (
              <div key={p.id}>
                <div className="flex justify-between text-sm"><span className="font-medium">{p.name}</span><span className="text-sand-500">{p.done} tasks · {Math.round(p.share * 100)}%</span></div>
                <div className="h-3 rounded-full bg-sand-100 overflow-hidden"><div className="h-full bg-brand-600 rounded-full" style={{ width: `${Math.round(p.share * 100)}%` }} /></div>
              </div>
            ))}
          </div>
          {d.suggestion && <p className="mt-3 text-sm bg-brand-50 rounded-xl p-3">💡 {d.suggestion}</p>}
        </Card>)}</Block>
    </div>
  )
}
