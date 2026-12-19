// The "current person" lives in localStorage key `saaya_person` (chosen on `/`).
import { useState } from 'react'

export const PEOPLE = [
  { id: 'ma', name: 'Ma', role: 'elder', emoji: '👵', blurb: 'Elder Mode' },
  { id: 'rohan', name: 'Rohan', role: 'lead', emoji: '👨', blurb: 'Son · lives with Ma' },
  { id: 'priya', name: 'Priya', role: 'caregiver', emoji: '👩', blurb: 'Daughter · 15 min away' },
  { id: 'amit', name: 'Amit', role: 'caregiver', emoji: '🧑', blurb: 'Son · in Pune' },
  { id: 'meena', name: 'Meena', role: 'helper', emoji: '🧕', blurb: 'House help' },
]

export const getPerson = () => localStorage.getItem('saaya_person')
export const setPerson = (id) => localStorage.setItem('saaya_person', id)
export const clearPerson = () => localStorage.removeItem('saaya_person')

export function usePerson() {
  const [id, setId] = useState(getPerson())
  return [id, (v) => { setPerson(v); setId(v) }]
}
