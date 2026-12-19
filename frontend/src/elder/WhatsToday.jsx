import React, { useEffect } from 'react'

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

const STATUS_LABELS = {
  en: {
    pending: 'Pending',
    reminding: 'Reminding...',
    done: 'Done ✓',
    missed: 'Missed',
    cancelled: 'Cancelled',
  },
  hi: {
    pending: 'बाकी',
    reminding: 'याद दिला रहे हैं...',
    done: 'पूरा ✓',
    missed: 'छूट गया',
    cancelled: 'रद्द',
  },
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

export default function WhatsToday({ tasks, lang, onClose, onSpeak }) {
  const labels = KIND_LABELS[lang]
  const statusLabels = STATUS_LABELS[lang]

  useEffect(() => {
    onSpeak()
  }, [onSpeak])

  const pendingTasks = tasks.filter(t => t.status === 'pending' || t.status === 'reminding')
  const doneTasks = tasks.filter(t => t.status === 'done')
  const missedTasks = tasks.filter(t => t.status === 'missed')

  const getStatusColor = (status) => {
    switch (status) {
      case 'done': return 'bg-green-100 text-green-800'
      case 'reminding': return 'bg-amber-100 text-amber-800'
      case 'missed': return 'bg-red-100 text-red-800'
      case 'cancelled': return 'bg-gray-100 text-gray-600'
      default: return 'bg-saaya-100 text-saaya-700'
    }
  }

  const formatTime = (isoString) => {
    return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-2xl max-w-md w-full max-h-[85vh] flex flex-col shadow-xl">
        {/* Header */}
        <div className="p-4 border-b border-saaya-200 flex items-center justify-between sticky top-0 bg-white rounded-t-2xl">
          <h2 className="text-xl font-semibold text-saaya-800">
            {lang === 'hi' ? 'आज के काम' : "Today's Tasks"}
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-saaya-500 hover:bg-saaya-100 transition-colors"
            aria-label={lang === 'hi' ? 'बंद करें' : 'Close'}
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Summary */}
        <div className="px-4 py-3 bg-saaya-50 border-b border-saaya-200 flex gap-4 text-sm">
          <div className="flex-1 text-center p-2 bg-green-100 rounded-xl">
            <p className="font-semibold text-green-800">{doneTasks.length}</p>
            <p className="text-green-600">{lang === 'hi' ? 'पूरे' : 'Done'}</p>
          </div>
          <div className="flex-1 text-center p-2 bg-saaya-100 rounded-xl">
            <p className="font-semibold text-saaya-800">{pendingTasks.length}</p>
            <p className="text-saaya-600">{lang === 'hi' ? 'बाकी' : 'Pending'}</p>
          </div>
          <div className="flex-1 text-center p-2 bg-red-100 rounded-xl">
            <p className="font-semibold text-red-800">{missedTasks.length}</p>
            <p className="text-red-600">{lang === 'hi' ? 'छूटे' : 'Missed'}</p>
          </div>
        </div>

        {/* Task List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {tasks.length === 0 ? (
            <div className="text-center py-12 text-saaya-500">
              <p className="text-lg">{lang === 'hi' ? 'आज कोई काम नहीं है' : 'No tasks today'}</p>
            </div>
          ) : (
            tasks.map((task) => (
              <div
                key={task.id}
                className={`p-4 rounded-xl border-2 transition-all ${
                  task.status === 'reminding' ? 'border-amber-400 pulse-animation bg-amber-50' :
                  task.status === 'done' ? 'border-green-300 bg-green-50' :
                  task.status === 'missed' ? 'border-red-300 bg-red-50' :
                  'border-saaya-200'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className="text-2xl mt-1" aria-hidden="true">
                    {KIND_ICONS[task.kind]}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <p className="font-medium text-saaya-900 truncate">{task.title}</p>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(task.status)}`}>
                        {statusLabels[task.status] || task.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-saaya-600">
                      <span className="flex items-center gap-1">
                        <span>{KIND_ICONS[task.kind]}</span>
                        {labels[task.kind] || labels.other}
                      </span>
                      <span className="flex items-center gap-1">
                        <span>⏰</span>
                        {formatTime(task.due_at)}
                      </span>
                    </div>
                    {task.notes && (
                      <p className="mt-2 text-sm text-saaya-700 flex items-center gap-1">
                        <span>📝</span>
                        {task.notes}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-saaya-200 bg-saaya-50 rounded-b-2xl">
          <button
            onClick={onSpeak}
            className="w-full py-3 px-4 bg-saaya-500 text-white rounded-xl font-medium text-base flex items-center justify-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1zm10.414-11H20a1 1 0 001-1v-4a1 1 0 00-1-1h-4a1 1 0 00-1 1v4a1 1 0 001 1z" />
            </svg>
            {lang === 'hi' ? 'फिर से पढ़ें' : 'Read Aloud Again'}
          </button>
        </div>
      </div>
    </div>
  )
}