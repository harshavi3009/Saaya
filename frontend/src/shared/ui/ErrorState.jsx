import Glyph from './Glyph.jsx'
// Friendly error with a retry button. Use when a screen's data can't be loaded.
export default function ErrorState({ title = "Can't reach the server", hint, onRetry }) {
  return (
    <div className="flex flex-col items-center text-center gap-2 py-10 px-6 animate-fade-up" role="alert">
      <div className="w-24 h-24 rounded-full bg-rose-soft text-rose flex items-center justify-center"><Glyph name="offline" size={46} /></div>
      <div className="text-xl font-extrabold mt-2">{title}</div>
      {hint && <div className="text-sm text-muted break-words max-w-full">{hint}</div>}
      {onRetry && (
        <button onClick={onRetry} className="press mt-3 min-h-12 px-7 rounded-full bg-solid text-on-solid font-bold">Try again</button>
      )}
    </div>
  )
}
