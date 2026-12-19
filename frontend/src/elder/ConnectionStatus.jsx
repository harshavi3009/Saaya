import React from 'react'

export default function ConnectionStatus({ connected, reconnecting, lang = 'en' }) {
  const t = { en: ['Connected', 'Reconnecting...', 'Offline'], hi: ['जुड़ा हुआ', 'पुनः जोड़ रहे हैं...', 'ऑफलाइन'] }[lang]
  const [label, dot, tone] = connected ? [t[0], 'bg-ok animate-pulse', 'text-ok'] : reconnecting ? [t[1], 'bg-warn animate-pulse', 'text-warn'] : [t[2], 'bg-danger', 'text-danger']
  return (
    <div className={`flex items-center gap-2 px-3 min-h-9 rounded-full bg-surface border border-line ${tone}`} title={label}>
      <span className={`w-2.5 h-2.5 rounded-full ${dot}`} aria-hidden="true" />
      <span className="text-sm font-bold">{label}</span>
    </div>
  )
}
