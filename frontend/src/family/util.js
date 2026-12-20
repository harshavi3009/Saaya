import { PEOPLE } from '../shared/person.js'

export const nameOf = (id) => PEOPLE.find((p) => p.id === id)?.name || id || 'Nobody'
export const pad = (n) => String(n).padStart(2, '0')
export const dateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

// "2026-12-27T08:00:00" -> "8:00 AM"
export function fmtTime(iso) {
  if (!iso) return ''
  const [h, m] = iso.slice(11, 16).split(':').map(Number)
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`
}
export const fmtDay = (iso) =>
  new Date(iso.slice(0, 10) + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })

export const KIND_ICON = { medicine: 'pill', meal: 'bowl', walk: 'steps', check: 'heartbeat', appointment: 'calendar', chore: 'sparkle', bill: 'receipt', other: 'pin' }
export const KINDS = Object.keys(KIND_ICON)

// Helpers only see tasks assigned to them (contract).
// Caretakers see Ma's day and their own tasks (not other family members' personal tasks)
export const visibleTasks = (tasks, me, role) => (role === 'caretaker' ? tasks.filter((t) => t.assignee_id === me || t.assignee_id === 'ma') : tasks)

// Replace-or-insert a task in a list (for live "task" messages).
export const upsert = (list, task) =>
  list.some((t) => t.id === task.id) ? list.map((t) => (t.id === task.id ? task : t)) : [...list, task]

export function describeEvent(e) {
  const d = e.data || {}
  switch (e.type) {
    case 'task.created': return ['plus', 'Task added']
    case 'task.updated': return ['pencil', 'Task updated']
    case 'task.reminded': return ['bell', `Reminder sent (step ${d.step ?? 0})`]
    case 'task.escalated': return ['alert', `Escalated to ${(d.to || []).map(nameOf).join(', ') || 'family'}`]
    case 'task.done': return ['checkCircle', `Done by ${nameOf(d.by || e.actor_id)} (${d.source || e.source})`]
    case 'task.missed': return ['xCircle', 'Task missed']
    case 'sos': return ['lifebuoy', `SOS from ${nameOf(d.by || e.actor_id)}`]
    case 'band.heartbeat': return ['signal', 'Band online']
    case 'band.obstacle': return ['alert', `Band: obstacle ahead (${d.distance_cm} cm)`]
    case 'band.drop': return ['stairs', `Band: stairs / drop warning (${d.distance_cm} cm)`]
    case 'shift.swap_requested': return ['swap', 'Shift swap requested']
    case 'shift.swap_accepted': return ['link', `Swap accepted by ${nameOf(d.by)}`]
    case 'handover.created': return ['clipboard', 'Handover created']
    case 'handover.acknowledged': return ['thumb', `Handover taken by ${nameOf(d.by)}`]
    case 'handover.overdue': return ['hourglass', 'Handover overdue']
    case 'reading.bp': return ['heart', `BP ${d.sys}/${d.dia}`]
    case 'reading.sugar': return ['drop', `Sugar ${d.mg_dl} mg/dL`]
    case 'note': return ['note', d.text || 'Note']
    default: return ['dot', e.type]
  }
}
