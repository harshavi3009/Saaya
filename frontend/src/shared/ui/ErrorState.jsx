// Friendly error with a retry button. Use when a screen's data can't be loaded.
export default function ErrorState({ title = "Can't reach the server", hint, onRetry }) {
  return (
    <div className="flex flex-col items-center text-center gap-2 py-10 px-6" role="alert">
      <div className="text-5xl">📡</div>
      <div className="text-lg font-semibold">{title}</div>
      {hint && <div className="text-sm text-sand-500 break-words max-w-full">{hint}</div>}
      {onRetry && (
        <button onClick={onRetry} className="mt-2 min-h-12 px-6 rounded-2xl bg-brand-600 text-white font-semibold">
          Try again
        </button>
      )}
    </div>
  )
}
