import { Link } from 'react-router-dom'
import { BackIcon } from './icons.jsx'

export default function BackLink({ to, label = 'Back' }) {
  return (
    <Link to={to} className="press inline-flex items-center gap-2 bg-surface rounded-full pl-3 pr-4 py-2 font-extrabold text-sm border border-line">
      <BackIcon size={18} /> {label}
    </Link>
  )
}
