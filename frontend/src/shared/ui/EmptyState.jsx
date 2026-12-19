export default function EmptyState({ icon = '🌿', title, hint, children }) {
  return (
    <div className="flex flex-col items-center text-center gap-2 py-10 px-6 text-sand-500">
      <div className="text-5xl">{icon}</div>
      <div className="text-lg font-semibold text-ink">{title}</div>
      {hint && <div className="text-sm">{hint}</div>}
      {children}
    </div>
  )
}
