// Pastel block. tone: white | lilac | sun | sky | rose | mint | ink.  i = stagger index for the entrance animation.
export const TONES = {
  white: 'bg-white text-ink',
  lilac: 'bg-lilac text-ink',
  sun: 'bg-sun text-ink',
  sky: 'bg-sky text-ink',
  rose: 'bg-rose text-ink',
  mint: 'bg-mint text-ink',
  ink: 'bg-ink text-white',
  lilacSoft: 'bg-lilac-soft text-ink',
}

export default function Card({ tone = 'white', i = 0, className = '', onClick, children, ...rest }) {
  const click = onClick ? 'cursor-pointer press' : ''
  return (
    <div
      onClick={onClick}
      style={{ animationDelay: `${i * 70}ms` }}
      className={`${TONES[tone]} rounded-card p-5 animate-fade-up ${tone === 'white' ? 'shadow-[0_2px_0_rgba(21,18,31,0.04),0_10px_30px_-12px_rgba(90,70,160,0.25)]' : ''} ${click} ${className}`}
      {...rest}
    >
      {children}
    </div>
  )
}
