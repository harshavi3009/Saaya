// Owner: Tanishka. Placeholder created in H1 so the route works.
import { useParams } from 'react-router-dom'
export default function DoctorPage() {
  const { token } = useParams()
  return <main className="p-6 text-xl">Doctor summary for {token} (Tanishka builds this)</main>
}
