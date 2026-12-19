import { PEOPLE } from '../person.js'

// Soft colour per person so the family is recognisable at a glance (demo people keep their colours,
// everyone else gets one from their id).
export const PERSON_TONE = { ma: 'bg-rose', rohan: 'bg-sun', priya: 'bg-sky', amit: 'bg-lilac', meena: 'bg-mint' }
const TONES = ['bg-sun', 'bg-sky', 'bg-lilac', 'bg-mint', 'bg-rose']
export const toneOf = (id = '') => PERSON_TONE[id] || TONES[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % TONES.length]

// Monogram avatar: first letter on the person's colour, with a small corner "shadow" cut-out.
export default function Avatar({ id, size = 40, ring = false, className = '' }) {
  const p = PEOPLE.find((x) => x.id === id)
  const letter = (p?.name || id || '?').trim().charAt(0).toUpperCase()
  return (
    <span
      title={p?.name}
      style={{ width: size, height: size, fontSize: size * 0.46 }}
      className={`relative overflow-hidden inline-flex items-center justify-center rounded-full shrink-0 font-display font-extrabold text-ink ${toneOf(id)} ${ring ? 'ring-2 ring-white' : ''} ${className}`}
    >
      <span className="absolute -right-[22%] -bottom-[22%] w-[62%] h-[62%] rounded-full bg-ink/10" />
      <span className="relative leading-none">{letter}</span>
    </span>
  )
}
