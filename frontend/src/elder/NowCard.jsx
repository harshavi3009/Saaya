import React from 'react'
import { Glyph } from '../shared/ui'

const KIND_ICONS = { medicine: 'pill', meal: 'bowl', walk: 'steps', check: 'heartbeat', appointment: 'calendar', chore: 'sparkle', bill: 'receipt', other: 'pin' }
const KIND_BG = { medicine: 'bg-lilac', meal: 'bg-mint', walk: 'bg-sky', check: 'bg-rose', appointment: 'bg-sky', chore: 'bg-sun', bill: 'bg-sun', other: 'bg-lilac' }

const KIND_LABELS = {
  en: { medicine: 'Medicine', meal: 'Meal', walk: 'Walk', check: 'Check-up', appointment: 'Appointment', chore: 'Chore', bill: 'Bill', other: 'Task' },
  hi: { medicine: 'दवा', meal: 'भोजन', walk: 'सैर', check: 'जांच', appointment: 'अपॉइंटमेंट', chore: 'काम', bill: 'बिल', other: 'काम' },
}
const STATUS_LABELS = {
  en: { pending: 'Coming up', reminding: 'Time now', done: 'Done', missed: 'Missed', cancelled: 'Cancelled' },
  hi: { pending: 'आने वाला', reminding: 'अभी समय है', done: 'पूरा', missed: 'छूट गया', cancelled: 'रद्द' },
}
const fmt = (iso) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

// Big animated tick: an empty ring that fills with a drawn check once the task is done.
function Tick({ done }) {
  return (
    <span className={`relative w-16 h-16 rounded-full flex items-center justify-center shrink-0 border-4 transition-all duration-500 ${done ? 'bg-ink border-ink scale-110' : 'bg-transparent border-ink/70'}`}>
      <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="#dcf56e" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 12.5l4.5 4.5L19 7.5" strokeDasharray="22" strokeDashoffset={done ? 0 : 22} style={{ transition: 'stroke-dashoffset .5s .15s ease' }} />
      </svg>
    </span>
  )
}

export default function NowCard({ task, nextTask, onDone, speaking, lang }) {
  const labels = KIND_LABELS[lang]

  if (!task) {
    return (
      <div className="bg-surface border border-line rounded-[2.5rem] p-8 text-center animate-pop">
        <div className="w-28 h-28 mx-auto mb-5 rounded-full bg-mint text-ink flex items-center justify-center animate-float"><Glyph name="checkCircle" size={64} /></div>
        <h2 className="text-4xl font-extrabold mb-2">{lang === 'hi' ? 'सब काम पूरे' : 'All caught up'}</h2>
        <p className="text-xl text-muted">{lang === 'hi' ? 'अभी कोई काम नहीं है। आराम करें।' : 'Nothing to do right now. Rest easy.'}</p>
        {nextTask && (
          <div className="mt-6 p-5 bg-surface-2 rounded-3xl text-left flex items-center gap-4">
            <span className={`w-14 h-14 rounded-2xl ${KIND_BG[nextTask.kind]} text-ink flex items-center justify-center`}><Glyph name={KIND_ICONS[nextTask.kind]} size={30} /></span>
            <div>
              <p className="text-sm font-extrabold tracking-widest text-muted">{lang === 'hi' ? 'अगला' : 'NEXT UP'}</p>
              <p className="text-2xl font-bold">{nextTask.title}</p>
              <p className="text-lg text-muted font-semibold">{fmt(nextTask.due_at)}</p>
            </div>
          </div>
        )}
      </div>
    )
  }

  const isReminding = task.status === 'reminding'
  const isDone = task.status === 'done'
  const isMed = task.kind === 'medicine'
  const bg = isDone ? 'bg-mint' : KIND_BG[task.kind] || 'bg-lilac'
  const doneLabel = lang === 'hi' ? 'पूरा हुआ' : 'Done'
  const actLabel = isMed ? (lang === 'hi' ? 'मैंने दवा ले ली' : 'I took my medicine') : (lang === 'hi' ? 'पूरा किया' : 'Mark done')

  return (
    <div className={`relative overflow-hidden ${bg} text-ink rounded-[2.5rem] p-6 transition-colors duration-500 animate-pop ${isReminding ? 'animate-pulse-ring' : ''}`}>
      <span className="absolute -right-8 -top-10 w-44 h-44 rounded-full bg-white/25" />
      <span className="absolute -left-10 -bottom-12 w-36 h-36 rounded-full bg-ink/10" />
      <span className="absolute right-3 top-3 opacity-[.14] rotate-12"><Glyph name={KIND_ICONS[task.kind] || 'pin'} size={150} /></span>

      <div className="relative flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 bg-ink text-white rounded-full pl-3 pr-4 min-h-10 font-bold text-base">
          <Glyph name={KIND_ICONS[task.kind] || 'pin'} size={20} /> {labels[task.kind] || labels.other}
        </span>
        <span className="rounded-full bg-white/60 px-4 min-h-10 inline-flex items-center font-extrabold">{STATUS_LABELS[lang][task.status] || task.status}</span>
      </div>

      <h2 className="relative font-display text-5xl font-extrabold leading-[1.05] mt-6">{task.title}</h2>
      {task.notes && <p className="relative text-2xl font-semibold mt-3 text-ink/80">{task.notes}</p>}
      <p className="relative inline-flex items-center gap-2 text-3xl font-extrabold mt-4">
        <Glyph name="bell" size={30} /> {fmt(task.due_at)}
        {task.repeat !== 'none' && <span className="text-lg font-bold text-ink/65 ml-1">· {task.repeat === 'daily' ? (lang === 'hi' ? 'रोज़' : 'daily') : (lang === 'hi' ? 'साप्ताहिक' : 'weekly')}</span>}
      </p>

      <button
        onClick={() => onDone(task.id)}
        disabled={isDone}
        aria-pressed={isDone}
        className="press relative mt-7 w-full min-h-[6.5rem] rounded-full bg-white/80 text-ink flex items-center gap-5 pl-5 pr-7 text-left disabled:opacity-100 focus:outline-none focus:ring-8 focus:ring-ink/20"
      >
        <Tick done={isDone} />
        <span className="font-display text-3xl font-extrabold leading-tight">{isDone ? doneLabel : actLabel}</span>
      </button>

      {speaking && (
        <p className="relative mt-4 inline-flex items-center gap-2 font-bold text-ink/75" role="status">
          <span className="flex gap-1 items-end h-5">{[0, 1, 2].map((i) => <span key={i} className="w-1.5 bg-ink rounded-full animate-wiggle" style={{ height: 8 + i * 5, animationDelay: `${i * 150}ms` }} />)}</span>
          {lang === 'hi' ? 'पढ़ रहा है...' : 'Reading aloud...'}
        </p>
      )}

      {nextTask && !isDone && (
        <div className="relative mt-5 flex items-center gap-3 bg-ink/90 text-white rounded-3xl p-4">
          <Glyph name={KIND_ICONS[nextTask.kind] || 'pin'} size={26} />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-extrabold tracking-widest text-white/60">{lang === 'hi' ? 'अगला' : 'NEXT'}</p>
            <p className="text-lg font-bold truncate">{nextTask.title}</p>
          </div>
          <p className="text-lg font-bold">{fmt(nextTask.due_at)}</p>
        </div>
      )}
    </div>
  )
}
