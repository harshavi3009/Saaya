const styles = {
  primary: 'bg-ink text-white',
  secondary: 'bg-white text-ink border-2 border-ink/10',
  soft: 'bg-lilac-soft text-ink',
  ghost: 'bg-transparent text-ink',
  danger: 'bg-danger text-white',
}

export default function Button({ variant = 'primary', className = '', disabled, ...props }) {
  return (
    <button
      disabled={disabled}
      className={`press min-h-12 px-6 rounded-full font-bold text-base disabled:opacity-40 ${styles[variant]} ${className}`}
      {...props}
    />
  )
}
