import React from 'react'

export default function LanguageToggle({ lang, onChange }) {
  return (
    <div className="relative inline-flex items-center p-1 bg-lilac-soft rounded-xl" role="group" aria-label="Language selection">
      <button
        onClick={() => onChange('en')}
        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
          lang === 'en'
            ? 'bg-white text-ink shadow-sm'
            : 'text-muted hover:text-ink'
        }`}
        aria-pressed={lang === 'en'}
      >
        EN
      </button>
      <button
        onClick={() => onChange('hi')}
        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
          lang === 'hi'
            ? 'bg-white text-ink shadow-sm'
            : 'text-muted hover:text-ink'
        }`}
        aria-pressed={lang === 'hi'}
      >
        हिंदी
      </button>
    </div>
  )
}