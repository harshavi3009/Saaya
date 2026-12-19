/**
 * Saaya API helper
 * All calls go to relative /api/... (Vite proxies to backend)
 * For demo on hotspot, set VITE_API_BASE=http://<IP>:8000/api or use localStorage 'apiBase'
 */

// Allow override via env (Vite) or localStorage for demo on phone hotspot
const getApiBase = () => {
  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem('apiBase')
    if (stored) return stored
  }
  // Vite env var at build time
  if (import.meta.env.VITE_API_BASE) return import.meta.env.VITE_API_BASE
  // Default: relative (proxied by Vite in dev)
  return '/api'
}

async function request(path, options = {}) {
  const base = getApiBase()
  const url = `${base}${path}`
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  }

  const response = await fetch(url, {
    ...options,
    headers,
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new Error(error.detail || `HTTP ${response.status}`)
  }

  if (response.status === 204) return null
  return response.json()
}

export const api = {
  // Health
  health: () => request('/health'),

  // Circle & People
  getCircle: () => request('/circle'),
  getElderProfile: () => request('/elder/profile'),

  // Tasks
  getTasks: (date) => {
    const params = date ? `?date=${date}` : ''
    return request(`/tasks${params}`)
  },
  createTask: (task) => request('/tasks', {
    method: 'POST',
    body: JSON.stringify(task),
  }),
  updateTask: (id, patch) => request(`/tasks/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  }),
  markTaskDone: (id, by, source = 'app') => request(`/tasks/${id}/done`, {
    method: 'POST',
    body: JSON.stringify({ by, source }),
  }),

  // Elder-specific
  getElderNow: () => request('/elder/now'),
  getElderToday: () => request('/elder/today'),

  // SOS
  triggerSOS: (by) => request('/sos', {
    method: 'POST',
    body: JSON.stringify({ by }),
  }),

  // Shifts & Roster
  getShifts: (from, to) => {
    const params = new URLSearchParams()
    if (from) params.append('from', from)
    if (to) params.append('to', to)
    return request(`/shifts?${params}`)
  },
  getOnDuty: () => request('/on-duty'),

  // Swaps
  createSwap: (shift_id, from_id) => request('/swaps', {
    method: 'POST',
    body: JSON.stringify({ shift_id, from_id }),
  }),
  getSwaps: (status = 'open') => request(`/swaps?status=${status}`),
  acceptSwap: (id, by) => request(`/swaps/${id}/accept`, {
    method: 'POST',
    body: JSON.stringify({ by }),
  }),

  // Handovers
  getHandovers: (status = 'waiting') => request(`/handovers?status=${status}`),
  ackHandover: (id, by) => request(`/handovers/${id}/ack`, {
    method: 'POST',
    body: JSON.stringify({ by }),
  }),

  // Events
  getEvents: (since_id, limit = 50, types) => {
    const params = new URLSearchParams()
    if (since_id) params.append('since_id', since_id)
    params.append('limit', limit)
    if (types) params.append('types', types)
    return request(`/events?${params}`)
  },

  // Band
  postBandEvent: (band_id, type, distance_cm, rssi) => request('/band/event', {
    method: 'POST',
    body: JSON.stringify({ band_id, type, distance_cm, rssi }),
  }),
  getBandNext: (band_id) => request(`/band/${band_id}/next`),

  // Public / Emergency
  getEmergency: (elder_id) => request(`/emergency/${elder_id}`),
  createDoctorLink: (created_by, hours = 24) => request('/doctor-links', {
    method: 'POST',
    body: JSON.stringify({ created_by, hours }),
  }),
  getDoctorSummary: (token) => request(`/doctor/${token}`),

  // AI
  aiHandover: (shift_id) => request('/ai/handover', {
    method: 'POST',
    body: JSON.stringify({ shift_id }),
  }),
  aiAsk: (question, asked_by) => request('/ai/ask', {
    method: 'POST',
    body: JSON.stringify({ question, asked_by }),
  }),
  aiReadPhoto: (file, kind) => {
    const form = new FormData()
    form.append('file', file)
    form.append('kind', kind)
    return fetch(`${getApiBase()}/ai/read-photo`, {
      method: 'POST',
      body: form,
    }).then(r => r.json())
  },
  aiVoiceTask: (text, by) => request('/ai/voice-task', {
    method: 'POST',
    body: JSON.stringify({ text, by }),
  }),
  aiGaps: (days = 7) => request(`/ai/gaps?days=${days}`),
  aiDigest: (date) => request(`/ai/digest${date ? `?date=${date}` : ''}`),
  aiPatterns: () => request('/ai/patterns'),
  aiWorkload: (days = 7) => request(`/ai/workload?days=${days}`),

  // Demo
  demoReset: () => request('/demo/reset', { method: 'POST' }),
  demoDueNow: (task_id) => request(`/demo/due-now/${task_id}`, { method: 'POST' }),
  demoEndShift: () => request('/demo/end-shift', { method: 'POST' }),

  // Config helpers for demo
  setApiBase: (base) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('apiBase', base)
    }
  },
  getApiBase,
}

export { getApiBase }
export default api