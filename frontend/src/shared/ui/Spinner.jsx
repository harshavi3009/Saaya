export default function Spinner({ label = 'Loading…' }) {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-sand-500" role="status">
      <div className="w-8 h-8 rounded-full border-4 border-brand-100 border-t-brand-600 animate-spin" />
      <span className="text-sm">{label}</span>
    </div>
  )
}
