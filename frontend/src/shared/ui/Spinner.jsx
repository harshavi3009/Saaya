export default function Spinner({ label = 'Loading…' }) {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-muted" role="status">
      <div className="relative w-14 h-14">
        <div className="absolute inset-0 rounded-full bg-lilac animate-float" />
        <div className="absolute inset-2 rounded-full bg-sun animate-float-slow" />
      </div>
      <span className="text-sm font-semibold">{label}</span>
    </div>
  )
}
