import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import * as api from '../shared/api.js'
import { useLive } from '../shared/live.js'
import { BigButton, Card, EmptyState, Sheet, Spinner, StatusChip } from '../shared/ui'
import { useFamily } from './FamilyContext.jsx'
import HandoverCard from './HandoverCard.jsx'
import { KIND_ICON, fmtTime, nameOf, upsert, visibleTasks } from './util.js'

export default function TodayScreen() {
  const { me, role } = useFamily()
  const [tasks, setTasks] = useState(null)
  const [duty, setDuty] = useState(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    // On-duty is a nice-to-have: if it fails, still show the tasks.
    Promise.all([api.tasks(), api.onDuty().catch(() => null)])
      .then(([t, d]) => { setTasks(t); setDuty(d); setError('') })
      .catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])
  useLive((m) => { if (m.kind === 'task') setTasks((l) => (l ? upsert(l, m.task) : l)) })

  const markDone = async (t) => {
    setBusy(true)
    try { const done = await api.markDone(t.id, { by: me, source: 'app' }); setTasks((l) => upsert(l, done)); setOpen(null) }
    catch (e) { setError(e.message) }
    setBusy(false)
  }

  if (error && !tasks) return <EmptyState icon="📡" title="Can't reach the server" hint={error}><button className="underline" onClick={load}>Try again</button></EmptyState>
  if (!tasks) return <Spinner />
  const list = visibleTasks(tasks, me, role).sort((a, b) => a.due_at.localeCompare(b.due_at))
  const current = open && list.find((t) => t.id === open)

  return (
    <div className="p-4 flex flex-col gap-3">
      <header>
        <h1 className="text-2xl font-bold">Today</h1>
        {duty && <p className="text-sand-500">On duty now: <b className="text-ink">{nameOf(duty.person_id)}</b> · {duty.shift.label}</p>}
      </header>
      {error && <p className="text-danger text-sm">{error}</p>}
      <HandoverCard />
      {list.length === 0 ? <EmptyState title="Nothing planned today" hint="Tap + to add a task." /> : (
        <ol className="flex flex-col gap-2">
          {list.map((t) => (
            <li key={t.id}>
              <Card onClick={() => setOpen(t.id)} className={`flex items-center gap-3 ${t.status === 'reminding' ? 'ring-2 ring-warn' : ''}`}>
                <span className="text-3xl">{KIND_ICON[t.kind] || '📌'}</span>
                <div className="flex-1 min-w-0">
                  <div className={`font-semibold truncate ${t.status === 'done' ? 'line-through text-sand-500' : ''}`}>{t.title}</div>
                  <div className="text-sm text-sand-500">{fmtTime(t.due_at)} · {nameOf(t.assignee_id)}</div>
                </div>
                <StatusChip status={t.status} />
              </Card>
            </li>
          ))}
        </ol>
      )}
      <Link to="/family/add" aria-label="Add task"
        className="fixed right-4 bottom-20 z-30 w-14 h-14 rounded-full bg-brand-600 text-white text-3xl flex items-center justify-center shadow-lg">+</Link>

      <Sheet open={!!current} onClose={() => setOpen(null)} title={current?.title}>
        {current && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2"><StatusChip status={current.status} /><span className="text-sand-500">{KIND_ICON[current.kind]} {current.kind}</span></div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="text-sand-500">Due</dt><dd>{fmtTime(current.due_at)}{current.repeat !== 'none' && ` · repeats ${current.repeat}`}</dd>
              <dt className="text-sand-500">For</dt><dd>{nameOf(current.assignee_id)}</dd>
              {current.notes && <><dt className="text-sand-500">Notes</dt><dd>{current.notes}</dd></>}
              {current.done_at && <><dt className="text-sand-500">Done</dt><dd>{fmtTime(current.done_at)} by {nameOf(current.done_by)}</dd></>}
              {current.source === 'ai' && <><dt className="text-sand-500">Added by</dt><dd>AI (confirmed by a person)</dd></>}
            </dl>
            {current.status !== 'done' && current.status !== 'cancelled' &&
              <BigButton variant="ok" disabled={busy} onClick={() => markDone(current)}>Mark done ✓</BigButton>}
          </div>
        )}
      </Sheet>
    </div>
  )
}
