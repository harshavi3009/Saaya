import { BellIcon } from './icons.jsx'

// Floating alert card that slides down. level 2-3 = orange, 4 = red (SOS / everyone).
export default function AlertBanner({ alert, onDismiss }) {
  if (!alert) return null
  const urgent = alert.level >= 4
  return (
    <div role="alert" key={alert.title + alert.body} className="px-3 pt-3 animate-slide-down">
      <div className={`flex items-center gap-3 rounded-3xl px-4 py-3 shadow-xl ${urgent ? 'bg-danger text-white' : 'bg-sun text-ink'}`}>
        <span className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${urgent ? 'bg-white/25 animate-wiggle' : 'bg-white/60 animate-wiggle'}`}>
          <BellIcon />
        </span>
        <div className="flex-1 min-w-0">
          <div className="font-extrabold leading-tight">{alert.title}</div>
          {alert.body && <div className="text-sm opacity-90 leading-snug">{alert.body}</div>}
        </div>
        {onDismiss && (
          <button onClick={onDismiss} aria-label="Dismiss" className="press text-2xl leading-none w-9 h-9 rounded-full bg-black/10">
            ×
          </button>
        )}
      </div>
    </div>
  )
}
