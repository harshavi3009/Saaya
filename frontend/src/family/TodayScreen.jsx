import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import * as api from '../shared/api.js'
import { useLive } from '../shared/live.js'
import { Glyph, ThemeToggle, Avatar, BellIcon, BigButton, Card, EmptyState, ErrorState, PlusIcon, Sheet, Spinner, StatusChip } from '../shared/ui'
import { useFamily } from './FamilyContext.jsx'
import HandoverCard from './HandoverCard.jsx'
import { KIND_ICON, addDays, dateStr, fmtTime, nameOf, upsert, visibleTasks } from './util.js'

const KIND_TONE = { medicine: 'lilac', meal: 'lime', walk: 'mint', check: 'rose', appointment: 'sky', chore: 'sun', bill: 'sun', other: 'lilac' }
const FILTERS = [['all', 'All'], ['medicine', 'Medicine'], ['meal', 'Meals'], ['walk', 'Walks'], ['check', 'Checks'], ['appointment', 'Visits']]
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening' }
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const DAY_START = 6 * 60, DAY_END = 22 * 60 // sundial runs 6 AM -> 10 PM
const minsOf = (iso) => Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16))
const STATUS_FILL = { done: '#15121f', missed: '#f7a8e6', reminding: '#ffbd59', pending: 'transparent', cancelled: 'transparent' }

// A sundial for Ma's day: tasks sit on an arc by time, the sun is "now", its shadow lies on the ground line.
function Sundial({ list }) {
  const W = 320, CX = 160, CY = 150, R = 128
  const at = (frac) => { const a = Math.PI * (1 - frac); return [CX + R * Math.cos(a), CY - R * Math.sin(a)] }
  const frac = (m) => Math.min(1, Math.max(0, (m - DAY_START) / (DAY_END - DAY_START)))
  const now = new Date()
  const nowF = frac(now.getHours() * 60 + now.getMinutes())
  const [sx, sy] = at(nowF)
  const arc = `M${CX - R} ${CY} A${R} ${R} 0 0 1 ${CX + R} ${CY}`
  const shadowW = 10 + Math.abs(nowF - 0.5) * 70
  return (
    <svg viewBox={`0 0 ${W} 178`} className="w-full" role="img" aria-label="Tasks across the day">
      <path d={arc} fill="none" stroke="#15121f" strokeOpacity=".18" strokeWidth="3" strokeDasharray="2 8" strokeLinecap="round" />
      <path d={arc} pathLength="1" fill="none" stroke="#15121f" strokeWidth="4" strokeLinecap="round" strokeDasharray="1" strokeDashoffset={1 - nowF} className="ring-draw" style={{ '--ring-full': 1 }} />
      <line x1="14" y1={CY + 12} x2={W - 14} y2={CY + 12} stroke="#15121f" strokeOpacity=".25" strokeWidth="2" strokeLinecap="round" />
      <ellipse cx={sx + (0.5 - nowF) * 26} cy={CY + 12} rx={shadowW} ry="4" fill="#15121f" opacity=".28" />
      {list.map((t) => {
        const [x, y] = at(frac(minsOf(t.due_at)))
        const due = t.status === 'reminding'
        return (
          <g key={t.id}>
            {due && <circle cx={x} cy={y} r="12" fill="#ffbd59" opacity=".35" className="animate-pulse" />}
            <circle cx={x} cy={y} r="7.5" fill={STATUS_FILL[t.status] || 'transparent'} stroke="#15121f" strokeWidth="2.5" />
            {t.status === 'done' && <path d={`M${x - 3} ${y} l2.2 2.4 L${x + 3.4} ${y - 2.4}`} stroke="#dcf56e" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
          </g>
        )
      })}
      <circle cx={sx} cy={sy} r="20" fill="#ffbd59" opacity=".35" />
      <circle cx={sx} cy={sy} r="13" fill="#ffbd59" stroke="#15121f" strokeWidth="2.5" className="sun-live" />
      {[['6 AM', CX - R], ['12 PM', CX], ['10 PM', CX + R]].map(([l, x]) => (
        <text key={l} x={x} y={CY + 30} textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#15121f" opacity=".55">{l}</text>
      ))}
    </svg>
  )
}

function Hero({ list, duty }) {
  const total = list.length
  const count = (st) => list.filter((t) => t.status === st).length
  const done = count('done'), due = count('reminding'), missed = count('missed'), upcoming = count('pending')
  return (
    <div className="flex flex-col gap-3">
      <div className="relative overflow-hidden rounded-[2.2rem] bg-lime text-ink p-6 pb-4 animate-pop">
        <div className="absolute -left-10 -top-12 w-40 h-40 rounded-full bg-lilac/70 animate-float" />
        <div className="absolute -right-8 top-24 w-28 h-28 rounded-full bg-white/30 animate-float-slow" />
        <div className="relative flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-extrabold tracking-[.18em] text-ink/55">TODAY'S CARE</div>
            <h2 className="font-display text-[2.2rem] leading-none font-extrabold mt-1.5">Ma's day</h2>
            <p className="mt-1.5 text-ink/70 font-bold">
              {total === 0 ? 'Nothing planned yet' : done === total ? 'Everything is done' : `${total - done} to go today`}
            </p>
          </div>
          <div className="text-right shrink-0">
            <div className="font-display text-5xl font-extrabold leading-none">{done}<span className="text-ink/40 text-3xl">/{total}</span></div>
            <div className="text-[11px] font-extrabold tracking-wider text-ink/55 mt-1">DONE</div>
          </div>
        </div>
        <div className="relative mt-3"><Sundial list={list} /></div>
        {duty?.person_id && (
          <div className="relative -mt-1 mb-1 inline-flex items-center gap-2 bg-ink rounded-full pl-1.5 pr-4 py-1.5 text-white">
            <Avatar id={duty.person_id} size={32} />
            <div className="leading-tight">
              <div className="text-[10px] font-bold tracking-wider text-white/60">ON DUTY</div>
              <div className="font-extrabold text-sm">{nameOf(duty.person_id)}</div>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-4 gap-2.5">
        {[['Done', done, 'bg-mint', 0], ['Due', due, 'bg-sun', 1], ['Missed', missed, 'bg-rose', 2], ['Next', upcoming, 'bg-lilac', 3]].map(([l, n, c, i]) => (
          <div key={l} style={{ animationDelay: `${120 + i * 70}ms` }} className={`${c} text-ink rounded-3xl py-3.5 text-center animate-pop`}>
            <div className="font-display text-3xl font-extrabold leading-none">{n}</div>
            <div className="text-[11px] font-extrabold tracking-wider mt-1.5 text-ink/65">{l.toUpperCase()}</div>
          </div>
        ))}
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
            className={`press animate-fade-up flex-1 h-[5.4rem] rounded-full flex flex-col items-center justify-center gap-1 border-2 transition-colors duration-300 ${
              on ? 'bg-solid text-on-solid border-ink' : 'bg-surface text-fg border-line'
            }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${isToday ? (on ? 'bg-on-solid' : 'bg-solid') : 'bg-transparent'}`} />
            <span className={`text-xs font-bold ${on ? 'text-on-solid/70' : 'text-muted'}`}>{DAYS[d.getDay()]}</span>
            <span className="text-lg font-black leading-none">{d.getDate()}</span>
          </button>
        )
      })}
    </div>
  )
}

function TaskTile({ t, i, onOpen, onTick }) {
  const done = t.status === 'done'
  const due = t.status === 'reminding'
  return (
    <Card tone={KIND_TONE[t.kind] || 'lilac'} i={i} onClick={onOpen}
      className={`relative overflow-hidden min-h-[158px] flex flex-col justify-between ${due ? 'col-span-2 animate-pulse-ring' : ''} ${done ? 'opacity-60' : ''}`}>
      <span className="absolute -right-3 -top-3 opacity-[.16] select-none rotate-12"><Glyph name={KIND_ICON[t.kind] || 'pin'} size={92} /></span>
      <div className="relative"><StatusChip status={t.status} /></div>
      <div className="relative">
        <div className={`text-xl font-black leading-tight ${done ? 'line-through' : ''}`}>{t.title}</div>
        <div className="text-sm font-semibold text-ink-soft mt-0.5">{fmtTime(t.due_at)}</div>
      </div>
      <div className="relative flex items-center gap-2">
        <Avatar id={t.assignee_id} size={30} ring />
        <span className="text-sm font-bold flex-1">{nameOf(t.assignee_id)}</span>
        {t.status !== 'cancelled' && (
          <button onClick={(e) => { e.stopPropagation(); if (!done) onTick(t) }} aria-label={done ? 'Done' : t.kind === 'medicine' ? 'Medicine taken' : 'Mark done'}
            className={`press w-11 h-11 rounded-full border-[3px] border-ink flex items-center justify-center transition-colors ${done ? 'bg-ink text-white' : 'text-transparent hover:text-ink/40'}`}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </button>
        )}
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
  const [kind, setKind] = useState('all')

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
        <h1 className="text-2xl font-extrabold leading-tight truncate">{greeting()}, {nameOf(me)}</h1>
        <p className="text-muted font-semibold text-sm">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</p>
      </div>
      <ThemeToggle />
      <Link to="/family/alerts" aria-label="Alerts" className="press relative w-12 h-12 rounded-full bg-surface flex items-center justify-center shadow-sm">
        <BellIcon />
        {unseen > 0 && <span className="absolute top-2 right-2.5 w-3 h-3 rounded-full bg-rose ring-2 ring-white" />}
      </Link>
    </header>
  )

  if (error && !tasks) return <div className="p-5">{header}<ErrorState hint={error} onRetry={load} /></div>
  const list = tasks ? visibleTasks(tasks, me, role).sort((a, b) => a.due_at.localeCompare(b.due_at)) : []
  const shown = kind === 'all' ? list : list.filter((t) => t.kind === kind)
  const current = open && list.find((t) => t.id === open)

  return (
    <div className="p-5 flex flex-col gap-5">
      {header}
      <HandoverCard />
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-8 lg:items-start">
      <div className="flex flex-col gap-5 lg:sticky lg:top-6">
        <Hero list={list} duty={duty} />
        <WeekStrip selected={day} onSelect={setDay} />
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex items-end justify-between">
          <h2 className="text-2xl font-black">{day === todayKey ? 'Your plan' : 'Plan for the day'}</h2>
          <Link to="/family/add" className="press inline-flex items-center gap-1.5 bg-solid text-on-solid rounded-full pl-3 pr-4 py-2 font-bold text-sm"><PlusIcon size={18} /> Add task</Link>
        </div>
        <div className="flex gap-2 overflow-x-auto scrollbar-none -mx-5 px-5" role="tablist" aria-label="Filter tasks">
          {FILTERS.map(([k, l]) => (
            <button key={k} role="tab" aria-selected={kind === k} onClick={() => setKind(k)}
              className={`press shrink-0 px-4 min-h-10 rounded-full text-sm font-bold border-2 transition-colors ${kind === k ? 'bg-solid text-on-solid border-solid' : 'bg-transparent text-fg-soft border-line'}`}>{l}</button>
          ))}
        </div>
        {!tasks ? <Spinner /> : shown.length === 0 ? (
          <EmptyState title={kind === 'all' ? 'Nothing planned' : 'Nothing here'} hint={kind === 'all' ? 'Tap Add task to plan something for Ma.' : 'No tasks of this type for this day.'} />
        ) : (
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
            {shown.map((t, i) => <TaskTile key={t.id} t={t} i={i} onOpen={() => setOpen(t.id)} onTick={markDone} />)}
          </div>
        )}
      </section>
      </div>

      <Sheet open={!!current} onClose={() => setOpen(null)} title={current?.title}>
        {current && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2 flex-wrap"><StatusChip solid status={current.status} />
              <span className="font-bold text-muted inline-flex items-center gap-1.5"><Glyph name={KIND_ICON[current.kind]} size={18} /> {current.kind}</span></div>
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
