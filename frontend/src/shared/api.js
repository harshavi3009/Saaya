// The ONLY place the app talks to the backend. One function per endpoint in docs/CONTRACT.md.
// VITE_USE_MOCK=true → answers come from mock.js (no server needed).
import { handle } from './mock.js'

export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'

async function request(method, path, { body, query } = {}) {
  const clean = {}
  Object.entries(query || {}).forEach(([k, v]) => v !== undefined && v !== null && (clean[k] = v))
  if (USE_MOCK) return handle(method, path, body, clean)

  const qs = new URLSearchParams(clean).toString()
  const isForm = body instanceof FormData
  const res = await fetch(path + (qs ? `?${qs}` : ''), {
    method,
    headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  })
  if (!res.ok) throw new Error(`${method} ${path} failed (${res.status})`)
  return res.json()
}
const get = (path, query) => request('GET', path, { query })
const post = (path, body, query) => request('POST', path, { body: body ?? {}, query })

// ----- Rishi: core -----
export const health = () => get('/api/health')
export const circle = () => get('/api/circle')
export const elderProfile = () => get('/api/elder/profile')
export const tasks = (date) => get('/api/tasks', { date })
export const createTask = (task) => post('/api/tasks', task)
export const updateTask = (id, fields) => request('PATCH', `/api/tasks/${id}`, { body: fields })
export const markDone = (id, { by, source = 'app' }) => post(`/api/tasks/${id}/done`, { by, source })
export const elderNow = () => get('/api/elder/now')
export const elderToday = () => get('/api/elder/today')
export const sos = (by) => post('/api/sos', { by })
export const shifts = (from, to) => get('/api/shifts', { from, to })
export const onDuty = () => get('/api/on-duty')
export const requestSwap = (shift_id, from_id) => post('/api/swaps', { shift_id, from_id })
export const swaps = (status) => get('/api/swaps', { status })
export const acceptSwap = (id, by) => post(`/api/swaps/${id}/accept`, { by })
export const handovers = (status) => get('/api/handovers', { status })
export const ackHandover = (id, by) => post(`/api/handovers/${id}/ack`, { by })
export const events = ({ since_id, limit = 50, types } = {}) =>
  get('/api/events', { since_id, limit, types: Array.isArray(types) ? types.join(',') : types })
export const demoReset = () => post('/api/demo/reset')
export const demoDueNow = (taskId) => post(`/api/demo/due-now/${taskId}`)
export const demoEndShift = () => post('/api/demo/end-shift')

// ----- Aditya: AI -----
export const aiHandover = (shift_id) => post('/api/ai/handover', { shift_id })
export const aiAsk = (question, asked_by) => post('/api/ai/ask', { question, asked_by })
export const aiReadPhoto = (file, kind = 'prescription') => {
  const form = new FormData()
  form.append('file', file)
  form.append('kind', kind)
  return request('POST', '/api/ai/read-photo', { body: form })
}
export const aiVoiceTask = (text, by) => post('/api/ai/voice-task', { text, by })
export const aiGaps = (days = 7) => get('/api/ai/gaps', { days })
export const aiDigest = (date) => get('/api/ai/digest', { date })
export const aiPatterns = () => get('/api/ai/patterns')
export const aiWorkload = (days = 7) => get('/api/ai/workload', { days })

// ----- Tanishka: public -----
export const emergency = (elderId) => get(`/api/emergency/${elderId}`)
export const createDoctorLink = (created_by, hours = 24) => post('/api/doctor-links', { created_by, hours })
export const doctorSummary = (token) => get(`/api/doctor/${token}`)
