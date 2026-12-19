import React from 'react'

const KIND_ICONS = {
  medicine: '💊',
  meal: '🍽️',
  walk: '🚶',
  check: '🩺',
  appointment: '🏥',
  chore: '🧹',
  bill: '💰',
  other: '📋',
}

const KIND_LABELS = {
  en: {
    medicine: 'Medicine',
    meal: 'Meal',
    walk: 'Walk',
    check: 'Check-up',
    appointment: 'Appointment',
    chore: 'Chore',
    bill: 'Bill',
    other: 'Task',
  },
  hi: {
    medicine: 'दवा',
    meal: 'भोजन',
    walk: 'सैर',
    check: 'जांच',
    appointment: 'अपॉइंटमेंट',
    chore: 'काम',
    bill: 'बिल',
    other: 'काम',
  },
}

const STATUS_LABELS = {
  en: {
    pending: 'Due now',
    reminding: 'Reminding...',
    done: 'Done ✓',
    missed: 'Missed',
    cancelled: 'Cancelled',
  },
  hi: {
    pending: 'अभी करना है',
    reminding: 'याद दिला रहे हैं...',
    done: 'पूरा ✓',
    missed: 'छूट गया',
    cancelled: 'रद्द',
  },
}

function StatusBadge({ status, lang, className = '' }) {
  const labels = STATUS_LABELS[lang]
  const baseClasses = 'inline-flex items-center px-3 py-1 rounded-full text-sm font-medium'
  const colorClasses = {
    pending: 'bg-lilac-soft text-ink',
    reminding: 'bg-amber-100 text-amber-800 animate-pulse-ring',
    done: 'bg-green-100 text-green-800',
    missed: 'bg-red-100 text-red-800',
    cancelled: 'bg-gray-100 text-gray-600',
  }
  return (
    <span className={`${baseClasses} ${colorClasses[status] || colorClasses.pending} ${className}`}>
      {labels[status] || status}
    </span>
  )
}

export default function NowCard({ task, nextTask, onDone, speaking, lang }) {
  const labels = KIND_LABELS[lang]
  const icon = task ? KIND_ICONS[task.kind] : '📋'
  const kindLabel = task ? labels[task.kind] : labels.other

  if (!task) {
    return (
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-line text-center">
        <div className="text-6xl mb-4">🎉</div>
        <h2 className="text-2xl font-semibold text-ink mb-2">
          {lang === 'hi' ? 'सब काम पूरे!' : 'All caught up!'}
        </h2>
        <p className="text-muted">
          {lang === 'hi' ? 'अभी कोई काम नहीं है। आराम करें।' : 'No tasks right now. Rest easy.'}
        </p>
        {nextTask && (
          <div className="mt-6 p-4 bg-page rounded-xl text-left">
            <p className="text-sm text-muted mb-1">
              {lang === 'hi' ? 'अगला:' : 'Next up:'}
            </p>
            <p className="font-medium text-ink">{nextTask.title}</p>
            <p className="text-sm text-muted">
              {new Date(nextTask.due_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>
        )}
      </div>
    )
  }

  const isReminding = task.status === 'reminding'
  const isDone = task.status === 'done'

  return (
    <div className={`bg-white rounded-2xl shadow-sm border-2 transition-all ${
      isReminding ? 'border-amber-400 animate-pulse-ring' : 'border-line'
    } ${isDone ? 'bg-green-50 border-green-300' : ''}`}>
      {/* Task Header */}
      <div className="p-4 border-b border-line flex items-start justify-between">
        <div className="flex items-center gap-3">
          <span className="text-4xl" aria-hidden="true">{icon}</span>
          <div>
            <p className="text-sm text-muted font-medium uppercase tracking-wide">
              {kindLabel}
            </p>
            <h2 className="text-4xl font-bold text-ink mt-1">{task.title}</h2>
          </div>
        </div>
        <StatusBadge status={task.status} lang={lang} />
      </div>

      {/* Task Details */}
      <div className="p-4 space-y-3">
        {task.notes && (
          <div className="flex items-center gap-3 text-ink">
            <span className="text-lg">📝</span>
            <p className="text-3xl">{task.notes}</p>
          </div>
        )}

        <div className="flex items-center gap-3 text-muted">
          <span className="text-lg">⏰</span>
          <p className="text-3xl">
            {new Date(task.due_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>

        {task.repeat !== 'none' && (
          <div className="flex items-center gap-3 text-muted">
            <span className="text-lg">🔄</span>
            <p className="text-base">
              {lang === 'hi' 
                ? (task.repeat === 'daily' ? 'रोज़' : 'साप्ताहिक')
                : (task.repeat === 'daily' ? 'Daily' : 'Weekly')
              }
            </p>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="p-4 border-t border-line flex gap-3">
        {/* Done Button - Huge */}
        <button
          onClick={() => onDone(task.id)}
          disabled={isDone}
          className={`flex-1 py-6 px-6 rounded-xl transition-all ${
            isDone 
              ? 'bg-green-500 text-white cursor-default' 
              : 'bg-ink text-white hover:bg-ink active:scale-[0.98] focus:ring-4 focus:ring-lilac'
          }`}
          aria-label={lang === 'hi' ? 'पूरा किया' : 'Mark as done'}
        >
          {isDone ? (
            <span className="flex items-center justify-center gap-2 animate-pop text-3xl font-bold">
              <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
              {lang === 'hi' ? 'पूरा हुआ' : 'Done'}
            </span>
          ) : (
            <span className="text-3xl font-bold">{lang === 'hi' ? 'पूरा किया' : 'Mark Done'}</span>
          )}
        </button>

        {/* Speaking indicator */}
        {speaking && (
          <button
            className="px-6 py-5 bg-lilac-soft text-ink rounded-xl font-medium text-base speaking flex items-center gap-2"
            disabled
            aria-label={lang === 'hi' ? 'पढ़ रहा है...' : 'Reading aloud...'}
          >
            <svg className="w-5 h-5 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1zm10.414-11H20a1 1 0 001-1v-4a1 1 0 00-1-1h-4a1 1 0 00-1 1v4a1 1 0 001 1z" />
            </svg>
            {lang === 'hi' ? 'पढ़ रहा है...' : 'Reading...'}
          </button>
        )}
      </div>

      {/* Next Task Preview */}
      {nextTask && !isDone && (
        <div className="px-4 pb-4 pt-2 border-t border-line">
          <p className="text-xs text-muted uppercase tracking-wide mb-2">
            {lang === 'hi' ? 'अगला' : 'Next'}
          </p>
          <div className="flex items-center gap-3 p-3 bg-page rounded-xl">
            <span className="text-2xl">{KIND_ICONS[nextTask.kind]}</span>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-ink truncate">{nextTask.title}</p>
              <p className="text-sm text-muted">
                {new Date(nextTask.due_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}