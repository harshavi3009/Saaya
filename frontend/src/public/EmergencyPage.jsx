// Owner: Tanishka. Placeholder created in H1 so the route works.
import { useParams } from 'react-router-dom'
export default function EmergencyPage() {
  const { elderId } = useParams()
  return <main className="p-6 text-xl">Emergency card for {elderId} (Tanishka builds this)</main>
}
