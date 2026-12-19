const styles = {
  primary: 'bg-brand-600 text-white active:bg-brand-700',
  ok: 'bg-ok text-white active:opacity-90',
  danger: 'bg-danger text-white active:opacity-90',
}

// Huge full-width button for the main action on a screen ("I've got it", "Mark done").
export default function BigButton({ variant = 'primary', className = '', disabled, ...props }) {
  return (
    <button
      disabled={disabled}
      className={`w-full min-h-16 px-6 rounded-3xl text-xl font-bold shadow-sm transition disabled:opacity-50 ${styles[variant]} ${className}`}
      {...props}
    />
  )
}
