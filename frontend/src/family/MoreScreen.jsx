import { useNavigate } from 'react-router-dom'
import * as api from '../shared/api.js'
import { USE_MOCK } from '../shared/api.js'
import { Button, Card } from '../shared/ui'
import { clearPerson } from '../shared/person.js'
import { useFamily } from './FamilyContext.jsx'
import { nameOf } from './util.js'

// Insights (H10) and Circle (H11) arrive in Stage 4. For now: switch person + demo buttons.
export default function MoreScreen() {
  const { me } = useFamily()
  const nav = useNavigate()
  return (
    <div className="p-4 flex flex-col gap-4">
      <h1 className="text-2xl font-bold">More</h1>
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
      <p className="text-sand-500 text-sm">Insights and the Circle screen come in Stage 4.</p>
    </div>
  )
}
