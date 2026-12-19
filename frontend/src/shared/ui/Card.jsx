export default function Card({ className = '', onClick, children }) {
  const clickable = onClick ? 'cursor-pointer active:bg-sand-100' : ''
  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-card border border-sand-200 shadow-sm p-4 ${clickable} ${className}`}
    >
      {children}
    </div>
  )
}
