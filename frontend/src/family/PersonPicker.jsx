import { useNavigate } from 'react-router-dom'
import { Avatar } from '../shared/ui'
import { PEOPLE, setPerson } from '../shared/person.js'

const TONE = { ma: 'bg-rose', rohan: 'bg-sun', priya: 'bg-sky', amit: 'bg-lilac', meena: 'bg-mint' }

// "Who are you?": switch between Rohan / Priya / Amit during the demo.
export default function PersonPicker() {
  const navigate = useNavigate()
  const choose = (p) => {
    setPerson(p.id)
    navigate(p.id === 'ma' ? '/elder' : '/family/today')
  }
  return (
    <main className="relative max-w-md mx-auto min-h-screen p-5 pb-10 overflow-hidden">
      <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-lilac animate-float" />
      <div className="absolute top-40 -left-10 w-24 h-24 rounded-full bg-sun/70 animate-float-slow" />
      <div className="relative pt-10 animate-fade-up">
        <div className="w-16 h-16 rounded-3xl bg-ink flex items-center justify-center mb-5">
          <svg viewBox="0 0 512 512" width="46" height="46"><circle cx="300" cy="236" r="148" fill="#b9a8f7" opacity="0.7" /><circle cx="256" cy="198" r="54" fill="#fff" /><path d="M148 372c0-62 48-104 108-104s108 42 108 104z" fill="#fff" /></svg>
        </div>
        <h1 className="text-5xl font-black">Saaya</h1>
        <p className="text-ink-soft font-semibold mt-1">Always with Ma, even when we can't be.</p>
      </div>
      <h2 className="relative text-2xl font-black mt-9 mb-4 animate-fade-up" style={{ animationDelay: '120ms' }}>Who is using this phone?</h2>
      <div className="relative grid grid-cols-2 gap-3">
        {PEOPLE.map((p, i) => (
          <button key={p.id} onClick={() => choose(p)} style={{ animationDelay: `${200 + i * 80}ms` }}
            className={`press animate-fade-up text-left rounded-[1.75rem] p-4 min-h-36 flex flex-col justify-between ${TONE[p.id]} ${i === 0 ? 'col-span-2 min-h-28 !flex-row !justify-start items-center gap-4' : ''}`}>
            <Avatar id={p.id} size={i === 0 ? 64 : 52} ring className="!bg-white/70" />
            <div>
              <div className="text-2xl font-black leading-tight">{p.name}</div>
              <div className="text-sm font-bold text-ink-soft">{p.blurb}</div>
            </div>
          </button>
        ))}
      </div>
    </main>
  )
}
