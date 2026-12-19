const styles = {
  primary: 'bg-solid text-on-solid',
  secondary: 'bg-surface text-fg border-2 border-line',
  soft: 'bg-lilac-soft text-fg',
  ghost: 'bg-transparent text-fg',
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
