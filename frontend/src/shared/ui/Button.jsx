const styles = {
  primary: 'bg-brand-600 text-white active:bg-brand-700',
  secondary: 'bg-white text-brand-700 border border-brand-600 active:bg-brand-50',
  ghost: 'bg-transparent text-brand-700 active:bg-brand-50',
  danger: 'bg-danger text-white active:opacity-90',
}

export default function Button({ variant = 'primary', className = '', disabled, ...props }) {
  return (
    <button
      disabled={disabled}
      className={`min-h-12 px-5 rounded-2xl font-semibold text-base transition disabled:opacity-50 ${styles[variant]} ${className}`}
      {...props}
    />
  )
}
