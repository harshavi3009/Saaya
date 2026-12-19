const tones = {
  neutral: 'bg-fg/10 text-fg-soft',
  glass: 'bg-white/70 text-ink',
  brand: 'bg-lilac-soft text-fg',
  ok: 'bg-mint-soft text-ok',
  warn: 'bg-sun-soft text-warn',
  danger: 'bg-rose-soft text-danger',
}

export default function Badge({ tone = 'neutral', className = '', children }) {
  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-bold whitespace-nowrap ${tones[tone]} ${className}`}>
      {children}
    </span>
  )
}
