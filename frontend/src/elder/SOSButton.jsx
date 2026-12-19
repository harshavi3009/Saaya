import React from 'react'

export default function SOSButton({ onPress, lang, texts }) {
  return (
    <button
      onClick={onPress}
      className="sos-button p-3 bg-red-500 text-white rounded-xl shadow-lg transition-all hover:bg-red-600 active:scale-95 focus:ring-4 focus:ring-red-300"
      aria-label={texts.sos}
      title={texts.sos}
    >
      <svg className="w-7 h-7" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>
      </svg>
    </button>
  )
}