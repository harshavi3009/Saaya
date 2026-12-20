// Fake backend for VITE_USE_MOCK=true. Shapes follow docs/CONTRACT.md. State lives in memory (reset on reload).

const pad = (n) => String(n).padStart(2, '0')
const dateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const iso = (d, h, m = 0) => `${dateStr(d)}T${pad(h)}:${pad(m)}:00`
const nowIso = () => {
  const d = new Date()
  return `${dateStr(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
const today = new Date()
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

const people = [
  { id: 'ma', name: 'Ma', role: 'elder', phone: '' },
  { id: 'rohan', name: 'Rohan', role: 'admin', phone: '' },
  { id: 'priya', name: 'Priya', role: 'member', phone: '' },
  { id: 'amit', name: 'Amit', role: 'member', phone: '' },
  { id: 'meena', name: 'Meena', role: 'caretaker', phone: '' },
]

const T = (id, title, kind, h, m, extra = {}) => ({
  id, title, kind, due_at: iso(today, h, m), repeat: 'daily', assignee_id: 'ma', status: 'pending',
  esc_step: 0, notes: '', photo_url: null, done_at: null, done_by: null, source: 'template', ...extra,
})

let tasks = [
  T(1, 'BP tablet', 'medicine', 8, 0, { status: 'done', done_at: iso(today, 8, 4), done_by: 'ma', notes: 'Small white tablet' }),
  T(2, 'Breakfast', 'meal', 8, 30, { status: 'done', done_at: iso(today, 8, 40), done_by: 'meena', assignee_id: 'meena' }),
  T(3, 'Sugar check', 'check', 10, 0, { status: 'missed', esc_step: 4 }),
  T(4, 'Evening walk', 'walk', 18, 30),
  T(5, 'Evening thyroid tablet', 'medicine', 19, 0, { notes: 'Before dinner' }),
  T(6, 'Pay electricity bill', 'bill', 20, 0, { assignee_id: 'amit', repeat: 'none' }),
]
let nextTaskId = 100

const WEEK = ['Morning', 'Evening', 'Bills & calls']
let shifts = []
for (let i = 0; i < 7; i++) {
  const d = addDays(today, i)
  shifts.push({ id: i * 3 + 1, person_id: 'rohan', start: iso(d, 7), end: iso(d, 14), label: 'Morning' })
  shifts.push({ id: i * 3 + 2, person_id: i % 2 ? 'amit' : 'priya', start: iso(d, 14), end: iso(d, 21), label: 'Evening' })
  if (i % 3 !== 2) shifts.push({ id: i * 3 + 3, person_id: 'amit', start: iso(d, 21), end: iso(d, 22), label: WEEK[2] })
}
let swaps = [{ id: 1, shift_id: shifts[4].id, from_id: shifts[4].person_id, to_id: null, status: 'open' }]
let nextSwapId = 10

let handovers = [{
  id: 1, shift_id: 1, from_id: 'rohan', to_id: 'priya', status: 'waiting', created_at: nowIso(), ack_at: null,
  summary: {
    text: 'Ma had a good morning. BP tablet and breakfast done; sugar check was missed.',
    done: ['BP tablet 8:04', 'Breakfast 8:40'], missed: ['Sugar check 10:00'],
    pending: ['Evening thyroid tablet 19:00'], upcoming: ['Evening walk 18:30', 'Electricity bill 20:00'],
  },
}]

let events = [
  { id: 1, at: iso(today, 8, 4), type: 'task.done', source: 'elder', actor_id: 'ma', task_id: 1, data: { by: 'ma', source: 'elder' } },
  { id: 2, at: iso(today, 8, 40), type: 'task.done', source: 'app', actor_id: 'meena', task_id: 2, data: { by: 'meena', source: 'app' } },
  { id: 3, at: iso(today, 10, 0), type: 'task.reminded', source: 'system', actor_id: null, task_id: 3, data: { step: 0 } },
  { id: 4, at: iso(today, 10, 2), type: 'task.escalated', source: 'system', actor_id: null, task_id: 3, data: { step: 2, to: ['rohan'] } },
  { id: 5, at: iso(today, 10, 6), type: 'task.missed', source: 'system', actor_id: null, task_id: 3, data: {} },
  { id: 6, at: iso(today, 12, 15), type: 'band.obstacle', source: 'band', actor_id: null, task_id: null, data: { distance_cm: 38 } },
]
let nextEventId = 100
let bandMedicineOnly = false

// ---- tiny live-update bus so useLive works in mock mode ----
const listeners = new Set()
export function mockSubscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) }
const emit = (msg) => listeners.forEach((fn) => fn(msg))
export function mockEmit(msg) { emit(msg) }

function logEvent(type, source, actor_id, task_id, data = {}) {
  const e = { id: nextEventId++, at: nowIso(), type, source, actor_id, task_id, data }
  events.unshift(e)
  emit({ kind: 'event', event: e })
  return e
}

const delay = (v) => new Promise((r) => setTimeout(() => r(structuredClone(v)), 150))
const find = (list, id) => list.find((x) => x.id === Number(id))

export async function handle(method, path, body, query = {}) {
  let m
  if (path === '/api/health') return delay({ ok: true })
  // care groups: in mock mode joining is accepted straight away (as a member)
  if (path === '/api/groups' && method === 'POST')
    return delay({ token: 'mock-admin', status: 'active', group: { id: 'mockgroup1', name: body.group_name, code: 'DEM-O12', band_key: 'mock-band-key' },
      person: { id: 'rohan', name: body.your_name, role: 'admin' } })
  if (path === '/api/groups/join')
    return delay({ token: 'mock-member', status: 'active', group: { id: 'mockgroup1', name: 'Sharma family' },
      person: { id: 'priya', name: body.name, role: 'member' } })
  if (path === '/api/auth/me') {
    const g = JSON.parse(localStorage.getItem('saaya_groups') || '[]').find((x) => x.id === localStorage.getItem('saaya_current'))
    return delay({ status: 'active', name: g?.myName, group: { id: g?.id, name: g?.name, code: g?.person?.role === 'admin' ? 'DEM-O12' : undefined, band_key: 'mock-band-key' }, person: g?.person })
  }
  if (path === '/api/auth/logout') return delay({ ok: true })
  if (path === '/api/groups/requests') return delay([])
  if (path === '/api/groups/members') return delay(people.map((p) => ({ ...p, devices: 1, last_seen: null })))
  if (path === '/api/auth/audit') return delay([{ id: 1, at: `${dateStr(new Date())}T09:00:00`, action: 'auth.login', actor_id: 'rohan', ip: '10.42.0.5', detail: '' }])
  if (path === '/api/circle') return delay({ id: 'sharma', name: 'Sharma family', elder_id: 'ma', people })
  if (path === '/api/elder/profile')
    return delay({ elder_id: 'ma', age: 72, blood_group: 'B+', allergies: ['Penicillin'], conditions_note: 'Hypertension, thyroid',
      contacts: [{ name: 'Rohan', phone: '' }] })

  if (path === '/api/tasks' && method === 'GET') return delay(tasks.filter((t) => t.due_at.startsWith(query.date || dateStr(new Date()))))
  if (path === '/api/tasks' && method === 'POST') {
    const t = { id: nextTaskId++, repeat: 'none', assignee_id: 'ma', status: 'pending', esc_step: 0, notes: '', photo_url: null,
      done_at: null, done_by: null, source: 'manual', ...body }
    tasks.push(t)
    logEvent('task.created', t.source === 'ai' ? 'ai' : 'app', body.created_by, t.id, {})
    emit({ kind: 'task', task: t })
    return delay(t)
  }
  if ((m = path.match(/^\/api\/tasks\/(\d+)$/)) && method === 'PATCH') {
    const t = find(tasks, m[1]); Object.assign(t, body)
    logEvent('task.updated', 'app', null, t.id, body); emit({ kind: 'task', task: t }); return delay(t)
  }
  if ((m = path.match(/^\/api\/tasks\/(\d+)\/done$/))) {
    const t = find(tasks, m[1])
    Object.assign(t, { status: 'done', done_at: nowIso(), done_by: body.by })
    logEvent('task.done', body.source || 'app', body.by, t.id, { by: body.by, source: body.source || 'app' })
    emit({ kind: 'task', task: t }); return delay(t)
  }
  if (path === '/api/elder/now') {
    const open = tasks.filter((t) => t.assignee_id === 'ma' && (t.status === 'pending' || t.status === 'reminding'))
    return delay({ now: open.find((t) => t.status === 'reminding') || null, next: open.find((t) => t.status === 'pending') || null })
  }
  if (path === '/api/elder/today') return delay(tasks.filter((t) => t.assignee_id === 'ma'))
  if (path === '/api/sos') {
    logEvent('sos', 'app', body.by, null, { by: body.by })
    emit({ kind: 'alert', level: 4, title: 'SOS', body: `${body.by} needs help`, task_id: null, to: people.map((p) => p.id) })
    return delay({ ok: true })
  }

  if (path === '/api/shifts' && method === 'POST') {
    const made = []
    for (let d = 0; d < (body.days || 1); d++) {
      const shift = (t) => { const x = new Date(t); x.setDate(x.getDate() + d); return `${dateStr(x)}T${pad(x.getHours())}:${pad(x.getMinutes())}:00` }
      made.push({ id: 1000 + shifts.length, person_id: body.person_id, start: shift(body.start), end: shift(body.end), label: body.label || '' })
      shifts.push(made[made.length - 1])
    }
    logEvent('shift.added', 'app', null, null, { person_id: body.person_id })
    return delay(made)
  }
  if ((m = path.match(/^\/api\/shifts\/(\d+)$/)) && method === 'DELETE') {
    shifts = shifts.filter((x) => x.id !== Number(m[1])); logEvent('shift.removed', 'app', null, null, {})
    return delay({ ok: true })
  }
  if (path === '/api/shifts') return delay(shifts)
  if (path === '/api/on-duty') {
    const n = nowIso(); const s = shifts.find((x) => x.start <= n && n < x.end) || shifts[0]
    return delay({ person_id: s.person_id, shift: s })
  }
  if (path === '/api/swaps' && method === 'POST') {
    const s = { id: nextSwapId++, shift_id: body.shift_id, from_id: body.from_id, to_id: null, status: 'open' }
    swaps.push(s); logEvent('shift.swap_requested', 'app', body.from_id, null, { swap_id: s.id }); return delay(s)
  }
  if (path === '/api/swaps') return delay(query.status ? swaps.filter((s) => s.status === query.status) : swaps)
  if ((m = path.match(/^\/api\/swaps\/(\d+)\/accept$/))) {
    const s = find(swaps, m[1]); s.status = 'accepted'; s.to_id = body.by
    find(shifts, s.shift_id).person_id = body.by
    logEvent('shift.swap_accepted', 'app', body.by, null, { by: body.by }); return delay(s)
  }
  if (path === '/api/handovers') return delay(query.status ? handovers.filter((h) => h.status === query.status) : handovers)
  if ((m = path.match(/^\/api\/handovers\/(\d+)\/ack$/))) {
    const h = find(handovers, m[1]); Object.assign(h, { status: 'acknowledged', ack_at: nowIso() })
    logEvent('handover.acknowledged', 'app', body.by, null, { by: body.by })
    emit({ kind: 'handover', handover: h }); return delay(h)
  }
  if (path === '/api/events') {
    let list = events
    if (query.types) { const ts = query.types.split(','); list = list.filter((e) => ts.includes(e.type)) }
    if (query.since_id) list = list.filter((e) => e.id > Number(query.since_id))
    return delay(list.slice(0, Number(query.limit) || 50))
  }

  // ---- AI (Aditya's endpoints; example answers) ----
  if (path === '/api/ai/ask') {
    const q = (body.question || '').toLowerCase()
    if (q.includes('who'))
      return delay({ answer: 'Ma gave herself the BP tablet at 8:04 AM today using Elder Mode.', source_event_ids: [1], confidence: 'high', provider: 'cache' })
    if (q.includes('week') || q.includes('miss'))
      return delay({ answer: 'One task was missed today: the 10:00 sugar check. Nothing else was missed.', source_event_ids: [3, 4, 5], confidence: 'medium', provider: 'cache' })
    if (q.includes('blood') || q.includes('weather'))
      return delay({ answer: "I can't find that in the care log.", source_event_ids: [], confidence: 'low', provider: 'cache' })
    return delay({ answer: 'Ma took her BP tablet at 8:04 today. The sugar check at 10:00 was missed.',
      source_event_ids: [1, 5], confidence: 'high', provider: 'cache' })
  }
  if (path === '/api/ai/read-photo')
    return delay({ raw_text: 'Tab Amlodipine 5mg 1-0-0, Tab Thyroxine 50mcg 0-0-1', provider: 'cache', drafts: [
      { title: 'Amlodipine 5mg', kind: 'medicine', due_at: iso(today, 8, 0), repeat: 'daily', assignee_id: 'ma', notes: 'Morning', source: 'ai', created_by: 'priya', confidence: 'high', why: 'Read "1-0-0" = morning' },
      { title: 'Thyroxine 50mcg', kind: 'medicine', due_at: iso(today, 21, 0), repeat: 'daily', assignee_id: 'ma', notes: 'Night', source: 'ai', created_by: 'priya', confidence: 'low', why: 'Handwriting unclear' } ] })
  if (path === '/api/ai/voice-task')
    return delay({ provider: 'cache', draft: { title: body.text.slice(0, 40), kind: 'other', due_at: iso(today, 18, 0), repeat: 'none',
      assignee_id: 'ma', notes: '', source: 'ai', created_by: body.by, confidence: 'low', why: 'Guessed from voice note' } })
  if (path === '/api/ai/gaps')
    return delay({ provider: 'cache', gaps: [{ start: iso(addDays(today, 3), 14), end: iso(addDays(today, 3), 21),
      message: 'Thursday evening has nobody on duty.', suggested_person_id: 'priya' }], clashes: [] })
  if (path === '/api/ai/digest')
    return delay({ provider: 'cache', text: "Today Ma took her morning BP tablet and breakfast. Sugar check was missed. Evening medicines still pending.", stats: { done: 2, missed: 1, pending: 3 } })
  if (path === '/api/ai/patterns')
    return delay({ provider: 'cache', items: [{ message: 'Sugar check is missed on 3 of the last 5 days.', severity: 'watch' },
      { message: 'Ma walks more on days Meena is around.', severity: 'info' }] })
  if (path === '/api/ai/workload')
    return delay({ provider: 'cache', suggestion: 'Rohan carries 60% of the care. Ask Amit to take one more evening.',
      people: [{ id: 'rohan', name: 'Rohan', done: 21, share: 0.6 }, { id: 'priya', name: 'Priya', done: 9, share: 0.26 }, { id: 'amit', name: 'Amit', done: 5, share: 0.14 }] })
  if (path === '/api/ai/handover') return delay(handovers[0].summary)

  // ---- Tanishka's public endpoints ----
  if (path === '/api/doctor-links')
    return delay({ token: 'demo-token', url: `${location.origin}/doctor/demo-token`, expires_at: iso(addDays(today, 1), 12) })

  if (path === '/api/demo/reset') return delay({ ok: true })
  if (path === '/api/demo/band-mode') {
    if (method === 'POST') { bandMedicineOnly = !!body?.medicine_only; emit({ kind: 'band_mode', medicine_only: bandMedicineOnly }) }
    return delay({ medicine_only: bandMedicineOnly })
  }
  if ((m = path.match(/^\/api\/demo\/due-now\/(\d+)$/))) {
    const t = find(tasks, m[1]); t.status = 'reminding'; t.due_at = nowIso(); emit({ kind: 'task', task: t })
    setTimeout(() => emit({ kind: 'alert', level: 2, title: `${t.title} not done`, body: 'Ma has not responded', task_id: t.id, to: ['rohan'] }), 3000)
    return delay(t)
  }
  if (path === '/api/demo/end-shift') {
    const h = handovers[0]; Object.assign(h, { status: 'waiting', ack_at: null, created_at: nowIso() })
    logEvent('handover.created', 'system', null, null, {}); emit({ kind: 'handover', handover: h })
    return delay({ ok: true })
  }

  throw new Error(`mock: no handler for ${method} ${path}`)
}
