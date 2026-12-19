import { useNavigate } from 'react-router-dom'
import { Card } from '../shared/ui'
import { PEOPLE, setPerson } from '../shared/person.js'

// "Who are you?": switch between Rohan / Priya / Amit during the demo.
export default function PersonPicker() {
  const navigate = useNavigate()
  const choose = (p) => {
    setPerson(p.id)
    navigate(p.id === 'ma' ? '/elder' : '/family/today')
  }
  return (
    <main className="max-w-md mx-auto p-5">
      <h1 className="text-4xl font-bold text-brand-700 mt-6">Saaya</h1>
      <p className="text-sand-500 mb-6">Always with Ma, even when we can't be.</p>
      <h2 className="text-xl font-semibold mb-3">Who is using this phone?</h2>
      <div className="flex flex-col gap-3">
        {PEOPLE.map((p) => (
          <Card key={p.id} onClick={() => choose(p)} className="flex items-center gap-4 min-h-16">
            <span className="text-4xl">{p.emoji}</span>
            <div>
              <div className="text-xl font-semibold">{p.name}</div>
              <div className="text-sm text-sand-500">{p.blurb}</div>
            </div>
          </Card>
        ))}
      </div>
    </main>
  )
}
