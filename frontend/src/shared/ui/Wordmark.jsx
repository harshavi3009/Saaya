// Animated "Saaya" logo: a sun that casts a long swaying shadow (saaya = shadow), plus letters that rise one by one
// and then keep shimmering in a slow colour wave.
export function Mark({ size = 48, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
      <ellipse cx="38" cy="54" rx="20" ry="4.5" fill="currentColor" opacity=".22" className="mark-shadow" />
      <g className="mark-sun">
        <circle cx="30" cy="28" r="17" fill="#a9c9ff" />
        <circle cx="30" cy="28" r="17" fill="none" stroke="#15121f" strokeOpacity=".12" strokeWidth="2" />
        <path d="M30 28a17 17 0 0112-16.2A17 17 0 0121 40 17 17 0 0130 28z" fill="#b9a8f7" />
        <circle cx="30" cy="28" r="6" fill="#15121f" />
      </g>
    </svg>
  )
}

export default function Wordmark({ size = 56, mark = true, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-[.28em] ${className}`} style={{ fontSize: size }} aria-label="Saaya">
      {mark && <Mark size={size * 0.95} />}
      <span className="font-logo font-bold tracking-tight leading-none inline-flex" aria-hidden="true">
        {'Saaya'.split('').map((c, i) => (
          <span key={i} className="wm-letter" style={{ '--i': i }}>{c}</span>
        ))}
      </span>
    </span>
  )
}
