import { ArrowIcon, CheckIcon } from './icons.jsx'

const styles = {
  primary: ['bg-ink text-white', 'bg-white text-ink'],
  ok: ['bg-mint text-ink', 'bg-ink text-white'],
  danger: ['bg-danger text-white', 'bg-white text-danger'],
}

// Huge full-width pill for the main action ("I've got it", "Mark done").
export default function BigButton({ variant = 'primary', className = '', disabled, children, ...props }) {
  const [bar, dot] = styles[variant]
  return (
    <button
      disabled={disabled}
      className={`press w-full min-h-16 pl-7 pr-2 rounded-full text-xl font-extrabold flex items-center justify-between disabled:opacity-40 ${bar} ${className}`}
      {...props}
    >
      <span>{children}</span>
      <span className={`w-12 h-12 rounded-full flex items-center justify-center ${dot}`}>
        {variant === 'ok' ? <CheckIcon /> : <ArrowIcon />}
      </span>
    </button>
  )
}
