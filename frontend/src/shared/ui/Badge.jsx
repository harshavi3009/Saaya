const tones = {
  neutral: 'bg-sand-100 text-sand-500',
  brand: 'bg-brand-100 text-brand-700',
  ok: 'bg-green-100 text-ok',
  warn: 'bg-amber-100 text-warn',
  danger: 'bg-red-100 text-danger',
}

export default function Badge({ tone = 'neutral', className = '', children }) {
  return (
    <span className={`inline-block px-2.5 py-0.5 rounded-full text-sm font-medium ${tones[tone]} ${className}`}>
      {children}
    </span>
  )
}
