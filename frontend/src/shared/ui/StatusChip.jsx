import Badge from './Badge.jsx'

// Task status → label + colour (statuses from docs/CONTRACT.md).
const map = {
  pending: ['Pending', 'neutral'],
  reminding: ['Reminding', 'warn'],
  done: ['Done ✓', 'ok'],
  missed: ['Missed', 'danger'],
  cancelled: ['Cancelled', 'neutral'],
}

export default function StatusChip({ status }) {
  const [label, tone] = map[status] || [status, 'neutral']
  return <Badge tone={tone}>{label}</Badge>
}
