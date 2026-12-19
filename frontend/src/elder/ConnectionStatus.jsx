import React from 'react'

export default function ConnectionStatus({ connected, reconnecting, lang = 'en' }) {
  const texts = {
    en: {
      connected: 'Connected',
      reconnecting: 'Reconnecting...',
      offline: 'Offline',
    },
    hi: {
      connected: 'जुड़ा हुआ',
      reconnecting: 'पुनः जोड़ रहे हैं...',
      offline: 'ऑफलाइन',
    },
  }

  const t = texts[lang]

  if (connected) {
    return (
      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-green-100 text-green-700" title={t.connected}>
        <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" aria-hidden="true"></span>
        <span className="text-xs font-medium">{t.connected}</span>
      </div>
    )
  }

  if (reconnecting) {
    return (
      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-700" title={t.reconnecting}>
        <svg className="w-4 h-4 animate-spin text-amber-500" fill="none" viewBox="0 0 24 24" aria-hidden="true">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
        <span className="text-xs font-medium">{t.reconnecting}</span>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-100 text-red-700" title={t.offline}>
      <span className="w-2 h-2 bg-red-500 rounded-full" aria-hidden="true"></span>
      <span className="text-xs font-medium">{t.offline}</span>
    </div>
  )
}