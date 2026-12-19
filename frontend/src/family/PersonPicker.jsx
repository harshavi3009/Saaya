import { useNavigate } from 'react-router-dom'
import { Ambient, Avatar, ArrowIcon, ThemeToggle, Wordmark } from '../shared/ui'
import useNight from '../shared/useNight.js'
import { PEOPLE, setPerson } from '../shared/person.js'

const TONE = { ma: 'bg-rose', rohan: 'bg-sun', priya: 'bg-sky', amit: 'bg-lilac', meena: 'bg-mint' }
const ROLE = { elder: 'Elder mode', lead: 'Lead', caregiver: 'Caregiver', helper: 'Helper' }

// "Who are you?": switch between Rohan / Priya / Amit during the demo.
export default function PersonPicker() {
  useNight()
  const navigate = useNavigate()
  const choose = (p) => {
    setPerson(p.id)
    navigate(p.id === 'ma' ? '/elder' : '/family/today')
  }
  return (
    <main className="relative min-h-screen px-5 pt-8 pb-12 flex flex-col items-center">
      <Ambient />
      <div className="absolute top-5 right-5 z-10"><ThemeToggle /></div>
      <div className="w-full max-w-xl">
        <header className="pt-10 pb-8">
          <Wordmark size={64} />
          <p className="mt-5 font-display text-2xl sm:text-3xl font-extrabold leading-tight max-w-sm animate-fade-up" style={{ animationDelay: '700ms' }}>
            Always with Ma, <span className="text-lilac">even when we can't be.</span>
          </p>
          <p className="mt-3 text-muted font-semibold animate-fade-up" style={{ animationDelay: '850ms' }}>Medicines, shifts and safety, shared by the whole family.</p>
        </header>

        <div className="flex items-center gap-3 mb-4 animate-fade-up" style={{ animationDelay: '950ms' }}>
          <h2 className="text-sm font-extrabold tracking-[.18em] text-muted">WHO IS USING THIS PHONE?</h2>
          <span className="flex-1 h-px bg-line" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          {PEOPLE.map((p, i) => (
            <button key={p.id} onClick={() => choose(p)} style={{ animationDelay: `${1000 + i * 90}ms` }}
              className={`group press animate-fade-up relative overflow-hidden text-left text-ink rounded-[2rem] p-5 flex flex-col justify-between ${TONE[p.id]} ${i === 0 ? 'col-span-2 min-h-32 !flex-row items-center gap-4' : 'min-h-44'}`}>
              <span className="absolute -right-6 -bottom-8 w-28 h-28 rounded-full bg-white/25 transition-transform duration-500 group-hover:scale-150" />
              <Avatar id={p.id} size={i === 0 ? 68 : 56} ring className="!bg-white/70" />
              <div className="relative flex-1">
                <div className="font-display text-3xl font-extrabold leading-none">{p.name}</div>
                <div className="text-sm font-bold text-ink/65 mt-1.5">{p.blurb}</div>
                <span className="inline-block mt-2 text-[10px] font-extrabold tracking-widest bg-ink/10 rounded-full px-2.5 py-1">{ROLE[p.role].toUpperCase()}</span>
              </div>
              <span className="relative w-11 h-11 rounded-full bg-ink text-white flex items-center justify-center transition-transform group-hover:translate-x-1 self-end"><ArrowIcon size={20} /></span>
            </button>
          ))}
        </div>
      </div>
    </main>
  )
}
