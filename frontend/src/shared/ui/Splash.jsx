import { useEffect, useState } from 'react'

// Opening animation, shown once per browser session.
export default function Splash() {
  const [show, setShow] = useState(() => !sessionStorage.getItem('saaya_splash'))
  useEffect(() => {
    if (!show) return
    sessionStorage.setItem('saaya_splash', '1')
    const t = setTimeout(() => setShow(false), 1600)
    return () => clearTimeout(t)
  }, [show])
  if (!show) return null
  return (
    <div className="fixed inset-0 z-[100] bg-lilac flex flex-col items-center justify-center animate-splash-out overflow-hidden" aria-hidden="true">
      <div className="absolute -top-10 -left-10 w-56 h-56 rounded-full bg-sun animate-float" />
      <div className="absolute bottom-16 -right-12 w-64 h-64 rounded-full bg-rose animate-float-slow" />
      <div className="absolute top-1/3 right-8 w-16 h-16 rounded-full bg-mint animate-float" />
      <div className="relative animate-pop">
        <div className="w-28 h-28 rounded-[2rem] bg-ink flex items-center justify-center shadow-2xl">
          <svg viewBox="0 0 512 512" width="84" height="84">
            <circle cx="300" cy="236" r="148" fill="#b9a8f7" opacity="0.7" />
            <circle cx="256" cy="198" r="54" fill="#fff" />
            <path d="M148 372c0-62 48-104 108-104s108 42 108 104z" fill="#fff" />
          </svg>
        </div>
      </div>
      <h1 className="relative mt-6 text-5xl font-black text-ink animate-fade-up" style={{ animationDelay: '250ms' }}>Saaya</h1>
      <p className="relative mt-2 text-ink-soft font-semibold animate-fade-up" style={{ animationDelay: '450ms' }}>Always with Ma, even when we can't be.</p>
    </div>
  )
}
