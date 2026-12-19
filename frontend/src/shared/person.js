// This device's care groups. No passwords: once a phone/browser has created or joined a group it stays in it.
// localStorage `saaya_groups`  = [{ id, name, token, status: 'pending'|'active', myName, person: {id,name,role} | null }]
// localStorage `saaya_current` = the group id the app opens with (the last one used).
// PEOPLE = the people of the current group, filled from GET /api/circle by GroupGate (shared/GroupGate.jsx).

const KEY = 'saaya_groups'
const CUR = 'saaya_current'

export const ROLE_LABEL = { admin: 'Admin', member: 'Member', caretaker: 'Caretaker', elder: 'Elder' }

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch { return [] } }
const write = (list) => localStorage.setItem(KEY, JSON.stringify(list))

export const savedGroups = () => read()
export const currentGroup = () => { const id = localStorage.getItem(CUR); return read().find((g) => g.id === id) || null }
export const setCurrent = (id) => localStorage.setItem(CUR, id)

// Add or update a group on this device (and make it the current one).
export function saveGroup(entry) {
  const list = read().filter((g) => g.id !== entry.id)
  list.unshift(entry)
  write(list)
  setCurrent(entry.id)
}

export function updateCurrent(fields) {
  const cur = currentGroup()
  if (!cur) return
  write(read().map((g) => (g.id === cur.id ? { ...g, ...fields } : g)))
}

// Forget a group on this device; the next saved one (if any) becomes current.
export function removeGroup(id) {
  const list = read().filter((g) => g.id !== id)
  write(list)
  if (localStorage.getItem(CUR) === id) {
    if (list[0]) setCurrent(list[0].id)
    else localStorage.removeItem(CUR)
  }
}

export const getToken = () => currentGroup()?.token || null
export const getPerson = () => currentGroup()?.person?.id || null
export const getRole = () => currentGroup()?.person?.role || null
export const signedIn = () => currentGroup()?.status === 'active' && !!getPerson()
export const homeFor = (role) => (role === 'elder' ? '/elder' : '/family/today')
// Used when the server says this device is no longer in the current group.
export const clearPerson = () => { const cur = currentGroup(); if (cur) removeGroup(cur.id) }

// ---- people of the current group (names and avatars everywhere in the app)
const DEMO_EMOJI = { ma: '👵', rohan: '👨', priya: '👩', amit: '🧑', meena: '🧕' }
export const PEOPLE = []
export function setPeople(list) {
  const shaped = (list || []).map((p) => {
    const m = /^(.*?) \((.*)\)$/.exec(p.name || '')       // "Priya (daughter, 15 min away)"
    return {
      ...p,
      name: m ? m[1] : p.name,
      blurb: m ? m[2] : ROLE_LABEL[p.role] || p.role,
      emoji: DEMO_EMOJI[p.id] || (p.role === 'elder' ? '👵' : null),
    }
  })
  PEOPLE.splice(0, PEOPLE.length, ...shaped)
}
