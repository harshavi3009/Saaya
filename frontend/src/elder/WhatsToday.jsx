import React from 'react'
import { Glyph } from '../shared/ui'

const KIND_ICONS = { medicine: 'pill', meal: 'bowl', walk: 'steps', check: 'heartbeat', appointment: 'calendar', chore: 'sparkle', bill: 'receipt', other: 'pin' }
const KIND_BG = { medicine: 'bg-lilac', meal: 'bg-mint', walk: 'bg-sky', check: 'bg-rose', appointment: 'bg-sky', chore: 'bg-sun', bill: 'bg-sun', other: 'bg-lilac' }
const STATUS_LABELS = {
  en: { pending: 'Coming up', reminding: 'Time now', done: 'Done', missed: 'Missed', cancelled: 'Cancelled' },
  hi: { pending: 'बाकी', reminding: 'अभी समय है', done: 'पूरा', missed: 'छूट गया', cancelled: 'रद्द' },
}
const fmt = (iso) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

// Today's list. Every open task has a round tick button Ma can press once she has done it (medicine especially).
export default function WhatsToday({ tasks, lang, onClose, onSpeak, onDone }) {
  const sl = STATUS_LABELS[lang]
  const count = (st) => tasks.filter((t) => t.status === st).length
  const open = (t) => t.status === 'pending' || t.status === 'reminding'
  const stats = [
    [lang === 'hi' ? 'पूरे' : 'Done', count('done'), 'bg-mint'],
    [lang === 'hi' ? 'बाकी' : 'To do', tasks.filter(open).length, 'bg-lilac'],
    [lang === 'hi' ? 'छूटे' : 'Missed', count('missed'), 'bg-rose'],
  ]
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-surface border border-line rounded-t-[2.5rem] sm:rounded-[2.5rem] max-w-lg w-full max-h-[90vh] flex flex-col animate-slide-up" onClick={(e) => e.stopPropagation()}>
        <div className="p-5 flex items-center justify-between">
          <h2 className="text-3xl font-extrabold">{lang === 'hi' ? 'आज के काम' : "Today's tasks"}</h2>
          <button onClick={onClose} aria-label={lang === 'hi' ? 'बंद करें' : 'Close'} className="press w-14 h-14 rounded-full bg-fg/10 text-fg flex items-center justify-center">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>

        <div className="px-5 grid grid-cols-3 gap-2.5">
          {stats.map(([l, n, c]) => (
            <div key={l} className={`${c} text-ink rounded-3xl py-3 text-center`}>
              <div className="font-display text-3xl font-extrabold leading-none">{n}</div>
              <div className="text-xs font-extrabold tracking-wider mt-1 text-ink/65">{l.toUpperCase()}</div>
            </div>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-3">
          {tasks.length === 0 ? (
            <p className="text-center py-12 text-muted text-xl">{lang === 'hi' ? 'आज कोई काम नहीं है' : 'No tasks today'}</p>
          ) : tasks.map((task) => {
            const done = task.status === 'done'
            return (
              <div key={task.id} className={`flex items-center gap-4 rounded-3xl p-4 border-2 ${task.status === 'reminding' ? 'border-sun animate-pulse-ring bg-sun-soft' : done ? 'border-transparent bg-mint-soft' : task.status === 'missed' ? 'border-transparent bg-rose-soft' : 'border-line bg-surface-2'}`}>
                <span className={`w-14 h-14 rounded-2xl ${KIND_BG[task.kind] || 'bg-lilac'} text-ink flex items-center justify-center shrink-0`}><Glyph name={KIND_ICONS[task.kind] || 'pin'} size={30} /></span>
                <div className="flex-1 min-w-0">
                  <p className={`text-2xl font-bold leading-tight ${done ? 'line-through opacity-70' : ''}`}>{task.title}</p>
                  <p className="text-lg text-muted font-semibold">{fmt(task.due_at)} · {sl[task.status] || task.status}</p>
                </div>
                {open(task) && onDone && (
                  <button onClick={() => onDone(task.id)} aria-label={lang === 'hi' ? 'पूरा किया' : 'Mark done'}
                    className="press w-16 h-16 rounded-full border-4 border-fg/40 text-transparent hover:text-fg/40 flex items-center justify-center shrink-0 focus:outline-none focus:ring-4 focus:ring-accent">
                    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                  </button>
                )}
                {done && <span className="w-16 h-16 rounded-full bg-ok/90 text-ink flex items-center justify-center shrink-0 bg-mint"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>}
              </div>
            )
          })}
        </div>

        <div className="p-5">
          <button onClick={onSpeak} className="press w-full min-h-16 rounded-full bg-accent text-ink text-xl font-extrabold flex items-center justify-center gap-3">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11" /></svg>
            {lang === 'hi' ? 'फिर से पढ़ें' : 'Read aloud again'}
          </button>
        </div>
      </div>
    </div>
  )
}
