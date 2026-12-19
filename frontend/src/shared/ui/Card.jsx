// Pastel block. tone: white | lilac | sun | sky | rose | mint | ink.  i = stagger index for the entrance animation.
export const TONES = {
  white: 'bg-surface text-fg',
  lilac: 'bg-lilac text-ink',
  sun: 'bg-sun text-ink',
  sky: 'bg-sky text-ink',
  rose: 'bg-rose text-ink',
  mint: 'bg-mint text-ink',
  ink: 'bg-surface-2 text-white',
  lilacSoft: 'bg-lilac-soft text-fg',
  lime: 'bg-lime text-ink',
}

export default function Card({ tone = 'white', i = 0, className = '', onClick, children, ...rest }) {
  const click = onClick ? 'cursor-pointer press' : ''
  return (
    <div
      onClick={onClick}
      style={{ animationDelay: `${i * 70}ms` }}
      className={`${TONES[tone]} rounded-card p-5 animate-fade-up ${tone === 'white' ? 'border border-line' : ''} ${click} ${className}`}
      {...rest}
    >
      {children}
    </div>
  )
}
