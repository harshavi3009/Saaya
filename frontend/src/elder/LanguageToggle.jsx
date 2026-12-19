import React from 'react'

export default function LanguageToggle({ lang, onChange }) {
  const b = (code, label) => (
    <button onClick={() => onChange(code)} aria-pressed={lang === code}
      className={`px-4 min-h-11 rounded-full text-base font-bold transition-all ${lang === code ? 'bg-accent text-ink' : 'text-fg-soft'}`}>{label}</button>
  )
  return (
    <div className="inline-flex items-center p-1 bg-surface border border-line rounded-full" role="group" aria-label="Language selection">
      {b('en', 'EN')}{b('hi', 'हिंदी')}
    </div>
  )
}
