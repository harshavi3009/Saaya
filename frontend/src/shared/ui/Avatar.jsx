import { PEOPLE } from '../person.js'

// Soft colour per person so the family is recognisable at a glance.
export const PERSON_TONE = { ma: 'bg-rose', rohan: 'bg-sun', priya: 'bg-sky', amit: 'bg-lilac', meena: 'bg-mint' }

export default function Avatar({ id, size = 40, ring = false, className = '' }) {
  const p = PEOPLE.find((x) => x.id === id)
  return (
    <span
      title={p?.name}
      style={{ width: size, height: size, fontSize: size * 0.52 }}
      className={`inline-flex items-center justify-center rounded-full shrink-0 ${PERSON_TONE[id] || 'bg-lilac-soft'} ${ring ? 'ring-2 ring-white' : ''} ${className}`}
    >
      {p?.emoji || '🙂'}
    </span>
  )
}
