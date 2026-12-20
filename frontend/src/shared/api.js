// The ONLY place the app talks to the backend. One function per endpoint in docs/CONTRACT.md.
// VITE_USE_MOCK=true → answers come from mock.js (no server needed).
import { handle } from './mock.js'
import { clearPerson, getToken } from './person.js'

export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'

async function request(method, path, { body, query } = {}) {
  const clean = {}
  Object.entries(query || {}).forEach(([k, v]) => v !== undefined && v !== null && (clean[k] = v))
  if (USE_MOCK) return handle(method, path, body, clean)

  const qs = new URLSearchParams(clean).toString()
  const isForm = body instanceof FormData
  const headers = {}
  if (body && !isForm) headers['Content-Type'] = 'application/json'
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(path + (qs ? `?${qs}` : ''), {
    method,
    headers,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  })
  if (!res.ok) {
    let detail = ''
    try { detail = (await res.json()).detail || '' } catch { /* not JSON */ }
    // This device is no longer in the group (declined, removed or left): forget it here and start over.
    if (res.status === 401 && getToken() === token && token) {
      clearPerson()
      if (location.pathname !== '/') location.assign('/')
    }
    const err = new Error(typeof detail === 'string' && detail ? detail : `${method} ${path} failed (${res.status})`)
    err.status = res.status
    throw err
  }
  return res.json()
}
const get = (path, query) => request('GET', path, { query })
const post = (path, body, query) => request('POST', path, { body: body ?? {}, query })

// ----- Care groups (no passwords: this device is enrolled once) -----
export const createGroup = (group_name, your_name, demo = false) => post('/api/groups', { group_name, your_name, demo })
export const joinGroup = (code, name) => post('/api/groups/join', { code, name })
export const whoAmI = () => get('/api/auth/me')
export const leaveGroup = () => post('/api/auth/logout')
export const joinRequests = () => get('/api/groups/requests')
export const approveJoin = (id, role) => post(`/api/groups/requests/${id}/approve`, { role })
export const rejectJoin = (id) => post(`/api/groups/requests/${id}/reject`)
export const members = () => get('/api/groups/members')
export const changeRole = (personId, role) => request('PATCH', `/api/groups/members/${personId}`, { body: { role } })
export const removeMember = (personId) => request('DELETE', `/api/groups/members/${personId}`)
export const newInviteCode = () => post('/api/groups/new-code')
export const auditLog = (limit = 30) => get('/api/auth/audit', { limit })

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
// Plan the roster: {person_id, start, end, label, days} -> the new shifts (days > 1 repeats it daily)
export const addShifts = (body) => post('/api/shifts', body)
export const removeShift = (id) => request('DELETE', `/api/shifts/${id}`)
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
// "Medicine buzz only": the band then taps only for medicine reminders (also "Meds now")
export const bandMode = () => get('/api/demo/band-mode')
export const setBandMode = (medicine_only) => post('/api/demo/band-mode', { medicine_only })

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
export const emergency = (groupId) => get(`/api/emergency/${groupId}`)
export const createDoctorLink = (created_by, hours = 24) => post('/api/doctor-links', { created_by, hours })
export const doctorSummary = (token) => get(`/api/doctor/${token}`)
