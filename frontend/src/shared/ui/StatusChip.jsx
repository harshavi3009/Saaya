import Badge from './Badge.jsx'

// Task status -> label + colour (statuses from docs/CONTRACT.md).
const map = {
  pending: ['Upcoming', 'glass'],
  reminding: ['Due now', 'warn'],
  done: ['Done ✓', 'ok'],
  missed: ['Missed', 'danger'],
  cancelled: ['Cancelled', 'neutral'],
}

export default function StatusChip({ status, solid = false }) {
  const [label, tone0] = map[status] || [status, 'neutral']
  const tone = solid && tone0 === 'glass' ? 'brand' : tone0
  return <Badge tone={tone}>{label}</Badge>
}
