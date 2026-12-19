import Glyph from './Glyph.jsx'

export default function EmptyState({ icon = 'leaf', title, hint, children }) {
  return (
    <div className="flex flex-col items-center text-center gap-2 py-10 px-6 animate-fade-up">
      <div className="w-24 h-24 rounded-full bg-lilac-soft text-lilac flex items-center justify-center animate-float"><Glyph name={icon} size={46} /></div>
      <div className="text-xl font-extrabold mt-2">{title}</div>
      {hint && <div className="text-sm text-muted max-w-xs">{hint}</div>}
      {children}
    </div>
  )
}
