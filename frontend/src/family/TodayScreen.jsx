import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import * as api from '../shared/api.js'
import { useLive } from '../shared/live.js'
import { Avatar, BellIcon, BigButton, Card, EmptyState, ErrorState, PlusIcon, Sheet, Spinner, StatusChip } from '../shared/ui'
import { useFamily } from './FamilyContext.jsx'
import HandoverCard from './HandoverCard.jsx'
import { KIND_ICON, addDays, dateStr, fmtTime, nameOf, upsert, visibleTasks } from './util.js'

const KIND_TONE = { medicine: 'sun', meal: 'sky', walk: 'mint', check: 'rose', appointment: 'lilac', chore: 'sky', bill: 'sun', other: 'lilac' }
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function Hero({ list, duty }) {
  const total = list.length
  const done = list.filter((t) => t.status === 'done').length
  const pct = total ? done / total : 0
  const R = 30, C = 2 * Math.PI * R
  return (
    <div className="relative overflow-hidden rounded-[2rem] bg-lilac p-6 min-h-[210px] animate-pop">
      {/* floating blobs */}
      <div className="absolute -right-3 top-4 w-24 h-24 rounded-full bg-sun animate-float shadow-[inset_-8px_-8px_0_rgba(0,0,0,0.08)]">
        <div className="absolute inset-[30%] rounded-full bg-lilac" />
      </div>
      <div className="absolute right-3 top-[7.4rem] w-16 h-9 rounded-full bg-ink rotate-[-24deg] animate-float-slow" />
      <div className="absolute right-2 bottom-5 w-14 h-14 rounded-full bg-mint animate-float shadow-[inset_-6px_-6px_0_rgba(0,0,0,0.08)]" style={{ animationDelay: '-2s' }} />

      <div className="relative">
        <h2 className="text-[2rem] leading-[1.05] font-black max-w-[58%]">Ma's day</h2>
        <p className="mt-1 text-ink-soft font-semibold max-w-[60%]">
          {total === 0 ? 'Nothing planned yet' : done === total ? 'Everything is done 🎉' : `${total - done} to go today`}
        </p>
        <div className="mt-5 flex items-center gap-3">
          <svg width="76" height="76" viewBox="0 0 76 76" role="img" aria-label={`${done} of ${total} done`}>
            <circle cx="38" cy="38" r={R} fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="9" />
            <circle cx="38" cy="38" r={R} fill="none" stroke="#15121f" strokeWidth="9" strokeLinecap="round"
              strokeDasharray={C} strokeDashoffset={C * (1 - pct)} transform="rotate(-90 38 38)"
              className="ring-draw" style={{ '--ring-full': C }} />
            <text x="38" y="44" textAnchor="middle" fontSize="19" fontWeight="900" fill="#15121f">{done}/{total}</text>
          </svg>
          {duty?.person_id && (
            <div className="flex items-center gap-2 bg-white/60 rounded-full pl-1.5 pr-4 py-1.5">
              <Avatar id={duty.person_id} size={34} ring />
              <div className="leading-tight">
                <div className="text-[11px] font-bold text-ink-soft">ON DUTY</div>
                <div className="font-extrabold">{nameOf(duty.person_id)}</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function WeekStrip({ selected, onSelect }) {
  const today = new Date()
  const start = addDays(today, -today.getDay())
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))
  return (
    <div className="flex justify-between gap-1.5" role="tablist" aria-label="Pick a day">
      {days.map((d, i) => {
        const key = dateStr(d), on = key === selected, isToday = key === dateStr(today)
        return (
          <button key={key} role="tab" aria-selected={on} onClick={() => onSelect(key)}
            style={{ animationDelay: `${i * 40}ms` }}
            className={`press animate-fade-up flex-1 h-[5.2rem] rounded-full flex flex-col items-center justify-center gap-1 border-2 transition-colors duration-300 ${
              on ? 'bg-ink text-white border-ink' : 'bg-white text-ink border-line'
            }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${isToday ? (on ? 'bg-sun' : 'bg-ink') : 'bg-transparent'}`} />
            <span className={`text-xs font-bold ${on ? 'text-white/70' : 'text-muted'}`}>{DAYS[d.getDay()]}</span>
            <span className="text-lg font-black leading-none">{d.getDate()}</span>
          </button>
        )
      })}
    </div>
  )
}

function TaskTile({ t, i, onOpen }) {
  const done = t.status === 'done'
  const due = t.status === 'reminding'
  return (
    <Card tone={KIND_TONE[t.kind] || 'lilac'} i={i} onClick={onOpen}
      className={`relative overflow-hidden min-h-[158px] flex flex-col justify-between ${due ? 'col-span-2 animate-pulse-ring' : ''} ${done ? 'opacity-60' : ''}`}>
      <span className="absolute -right-2 -top-3 text-7xl opacity-25 select-none">{KIND_ICON[t.kind] || '📌'}</span>
      <div className="relative"><StatusChip status={t.status} /></div>
      <div className="relative">
        <div className={`text-xl font-black leading-tight ${done ? 'line-through' : ''}`}>{t.title}</div>
        <div className="text-sm font-semibold text-ink-soft mt-0.5">{fmtTime(t.due_at)}</div>
      </div>
      <div className="relative flex items-center gap-2">
        <Avatar id={t.assignee_id} size={30} ring />
        <span className="text-sm font-bold">{nameOf(t.assignee_id)}</span>
      </div>
    </Card>
  )
}

export default function TodayScreen() {
  const { me, role, unseen } = useFamily()
  const todayKey = useMemo(() => dateStr(new Date()), [])
  const [day, setDay] = useState(todayKey)
  const [tasks, setTasks] = useState(null)
  const [duty, setDuty] = useState(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    // On-duty is a nice-to-have: if it fails, still show the tasks.
    Promise.all([api.tasks(day), api.onDuty().catch(() => null)])
      .then(([t, d]) => { setTasks(t); setDuty(d); setError('') })
      .catch((e) => setError(e.message))
  }, [day])
  useEffect(() => { setTasks(null); load() }, [load])
  useLive((m) => {
    if (m.kind === 'task' && m.task.due_at.startsWith(day)) setTasks((l) => (l ? upsert(l, m.task) : l))
    if (m.kind === 'handover') api.onDuty().then(setDuty).catch(() => {}) // someone took over: update "On duty"
  })

  const markDone = async (t) => {
    setBusy(true)
    try { const done = await api.markDone(t.id, { by: me, source: 'app' }); setTasks((l) => upsert(l, done)); setOpen(null) }
    catch (e) { setError(e.message) }
    setBusy(false)
  }

  const header = (
    <header className="flex items-center gap-3 animate-fade-up">
      <Avatar id={me} size={52} ring />
      <div className="flex-1 min-w-0">
        <h1 className="text-2xl font-black leading-tight truncate">Hello, {nameOf(me)}</h1>
        <p className="text-muted font-semibold text-sm">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</p>
      </div>
      <Link to="/family/alerts" aria-label="Alerts" className="press relative w-12 h-12 rounded-full bg-white flex items-center justify-center shadow-sm">
        <BellIcon />
        {unseen > 0 && <span className="absolute top-2 right-2.5 w-3 h-3 rounded-full bg-rose ring-2 ring-white" />}
      </Link>
    </header>
  )

  if (error && !tasks) return <div className="p-5">{header}<ErrorState hint={error} onRetry={load} /></div>
  const list = tasks ? visibleTasks(tasks, me, role).sort((a, b) => a.due_at.localeCompare(b.due_at)) : []
  const current = open && list.find((t) => t.id === open)

  return (
    <div className="p-5 flex flex-col gap-5">
      {header}
      <HandoverCard />
      <Hero list={list} duty={duty} />
      <WeekStrip selected={day} onSelect={setDay} />

      <section className="flex flex-col gap-3">
        <div className="flex items-end justify-between">
          <h2 className="text-2xl font-black">{day === todayKey ? 'Your plan' : 'Plan for the day'}</h2>
          <Link to="/family/add" className="press inline-flex items-center gap-1.5 bg-ink text-white rounded-full pl-3 pr-4 py-2 font-bold text-sm"><PlusIcon size={18} /> Add task</Link>
        </div>
        {!tasks ? <Spinner /> : list.length === 0 ? (
          <EmptyState title="Nothing planned" hint="Tap Add task to plan something for Ma." />
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {list.map((t, i) => <TaskTile key={t.id} t={t} i={i} onOpen={() => setOpen(t.id)} />)}
          </div>
        )}
      </section>

      <Sheet open={!!current} onClose={() => setOpen(null)} title={current?.title}>
        {current && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2 flex-wrap"><StatusChip solid status={current.status} />
              <span className="font-bold text-muted">{KIND_ICON[current.kind]} {current.kind}</span></div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 bg-page rounded-3xl p-4">
              <dt className="text-muted font-semibold">Due</dt><dd className="font-bold">{fmtTime(current.due_at)}{current.repeat !== 'none' && ` · repeats ${current.repeat}`}</dd>
              <dt className="text-muted font-semibold">For</dt><dd className="font-bold flex items-center gap-2"><Avatar id={current.assignee_id} size={26} />{nameOf(current.assignee_id)}</dd>
              {current.notes && <><dt className="text-muted font-semibold">Notes</dt><dd className="font-bold">{current.notes}</dd></>}
              {current.done_at && <><dt className="text-muted font-semibold">Done</dt><dd className="font-bold">{fmtTime(current.done_at)} by {nameOf(current.done_by)}</dd></>}
              {current.source === 'ai' && <><dt className="text-muted font-semibold">Added by</dt><dd className="font-bold">AI, confirmed by a person</dd></>}
            </dl>
            {current.status !== 'done' && current.status !== 'cancelled' &&
              <BigButton variant="ok" disabled={busy} onClick={() => markDone(current)}>Mark done</BigButton>}
          </div>
        )}
      </Sheet>
    </div>
  )
}
