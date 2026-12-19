// Red/amber banner for live alerts. level 2-3 = amber, 4 = red (SOS / everyone).
export default function AlertBanner({ alert, onDismiss }) {
  if (!alert) return null
  const urgent = alert.level >= 4
  return (
    <div
      role="alert"
      className={`flex items-start gap-3 px-4 py-3 text-white ${urgent ? 'bg-danger' : 'bg-warn'}`}
    >
      <div className="flex-1">
        <div className="font-bold">{alert.title}</div>
        {alert.body && <div className="text-sm opacity-95">{alert.body}</div>}
      </div>
      {onDismiss && (
        <button onClick={onDismiss} aria-label="Dismiss" className="text-2xl leading-none px-2">
          ×
        </button>
      )}
    </div>
  )
}
