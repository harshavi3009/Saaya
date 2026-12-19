import { Link, useNavigate } from 'react-router-dom'
import * as api from '../shared/api.js'
import { USE_MOCK } from '../shared/api.js'
import { Button, Card } from '../shared/ui'
import { clearPerson } from '../shared/person.js'
import { useFamily } from './FamilyContext.jsx'
import { nameOf } from './util.js'

// Menu: Insights, Circle, switch person, demo buttons.
export default function MoreScreen() {
  const { me } = useFamily()
  const nav = useNavigate()
  return (
    <div className="p-4 flex flex-col gap-4">
      <h1 className="text-2xl font-bold">More</h1>
      <div className="flex flex-col gap-2">
        <Link to="/family/insights"><Card className="flex items-center gap-3"><span className="text-3xl">📊</span><div className="flex-1"><div className="font-semibold">Insights</div><div className="text-sm text-sand-500">Digest, gaps, patterns, workload</div></div>›</Card></Link>
        <Link to="/family/circle"><Card className="flex items-center gap-3"><span className="text-3xl">👪</span><div className="flex-1"><div className="font-semibold">Care circle</div><div className="text-sm text-sand-500">People, roles, doctor link</div></div>›</Card></Link>
      </div>
      <Card>
        <div className="text-sand-500 text-sm">You are</div>
        <div className="text-xl font-semibold mb-2">{nameOf(me)}</div>
        <Button variant="secondary" onClick={() => { clearPerson(); nav('/') }}>Switch person</Button>
      </Card>
      <Card className="flex flex-col gap-2">
        <div className="font-semibold">Demo buttons {USE_MOCK && <span className="text-sand-500 text-sm">(mock mode)</span>}</div>
        <Button variant="secondary" onClick={() => api.demoDueNow(5)}>Make "Evening thyroid tablet" due now</Button>
        <Button variant="secondary" onClick={() => api.sos('ma')}>Pretend Ma pressed SOS</Button>
        <Button variant="secondary" onClick={() => api.demoEndShift()}>End shift (creates a handover)</Button>
        <Button variant="secondary" onClick={() => api.demoReset().then(() => location.reload())}>Reset demo</Button>
      </Card>
    </div>
  )
}
