import { useEffect, useState } from 'react'
import Wordmark from './Wordmark.jsx'

// Opening animation, shown once per browser session.
export default function Splash() {
  const [show, setShow] = useState(() => !sessionStorage.getItem('saaya_splash'))
  useEffect(() => {
    if (!show) return
    sessionStorage.setItem('saaya_splash', '1')
    const t = setTimeout(() => setShow(false), 2200)
    return () => clearTimeout(t)
  }, [show])
  if (!show) return null
  return (
    <div className="night fixed inset-0 z-[100] bg-[#0d0d11] text-white flex flex-col items-center justify-center animate-splash-out overflow-hidden" style={{ animationDelay: '1.6s', '--wm-a': '#f4f2fb', '--wm-b': '#a9c9ff', '--wm-c': '#b9a8f7', '--wm-d': '#f7a8e6' }} aria-hidden="true">
      <div className="absolute w-[34rem] h-[34rem] rounded-full bg-lilac/25 blur-3xl animate-float" />
      <div className="absolute w-80 h-80 -bottom-24 -left-24 rounded-full bg-sky/15 blur-3xl animate-float-slow" />
      <div className="relative"><Wordmark size={60} /></div>
      <p className="relative mt-5 text-white/60 font-semibold tracking-wide animate-fade-up" style={{ animationDelay: '900ms' }}>Always with Ma, even when we can't be.</p>
      <div className="relative mt-8 w-40 h-1 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-lilac bar-grow" style={{ animationDuration: '1.8s', animationDelay: '.2s' }} /></div>
    </div>
  )
}
