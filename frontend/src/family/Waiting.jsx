import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import * as api from '../shared/api.js'
import { currentGroup, homeFor, removeGroup, savedGroups, setCurrent, updateCurrent } from '../shared/person.js'

// After "Ask to join": wait until the group's admin accepts (and picks the role) or declines.
export default function Waiting() {
  const navigate = useNavigate()
  const cur = currentGroup()
  const [status, setStatus] = useState(cur?.status)

  useEffect(() => {
    if (!cur || cur.status === 'active') return
    let stop = false
    const check = async () => {
      try {
        const m = await api.whoAmI()
        if (stop) return
        if (m.status === 'active') {
          updateCurrent({ status: 'active', person: m.person, name: m.group.name, group: m.group })
          navigate(homeFor(m.person.role), { replace: true })
          return
        }
        updateCurrent({ status: m.status })
        setStatus(m.status)
      } catch { /* offline: try again */ }
    }
    check()
    const id = setInterval(check, 3000)
    return () => { stop = true; clearInterval(id) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (!cur) return <Navigate to="/welcome" replace />
  if (cur.status === 'active') return <Navigate to={homeFor(cur.person?.role)} replace />

  const forget = async () => {
    await api.leaveGroup().catch(() => {})
    removeGroup(cur.id)
    navigate('/', { replace: true })
  }
  const others = savedGroups().filter((g) => g.id !== cur.id && g.status === 'active')

  return (
    <main className="max-w-md mx-auto min-h-screen p-5 flex flex-col gap-5 justify-center">
      {status === 'rejected' ? (
        <div className="bg-white rounded-[2rem] p-6 flex flex-col gap-3 animate-pop">
          <span className="text-5xl">🙁</span>
          <h1 className="text-3xl font-black">Not accepted</h1>
          <p className="font-semibold text-ink-soft">The admin of <b>{cur.name}</b> declined the request. Check the code with them and try again.</p>
          <button onClick={forget} className="press bg-ink text-white font-extrabold rounded-full min-h-14">Try again</button>
        </div>
      ) : (
        <div className="bg-white rounded-[2rem] p-6 flex flex-col gap-3 animate-pop">
          <span className="text-5xl animate-float">⏳</span>
          <h1 className="text-3xl font-black">Waiting for the admin</h1>
          <p className="font-semibold text-ink-soft">
            Hi {cur.myName}! Your request to join <b>{cur.name}</b> was sent. The admin will accept you and choose your
            role. This page opens the group by itself.
          </p>
          <button onClick={forget} className="press bg-lilac-soft font-extrabold rounded-full min-h-12">Cancel request</button>
        </div>
      )}
      {others.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="font-extrabold text-ink-soft">Your other groups</p>
          {others.map((g) => (
            <button key={g.id} onClick={() => { setCurrent(g.id); location.assign('/') }}
              className="press bg-white rounded-2xl p-4 text-left font-extrabold">{g.name}</button>
          ))}
        </div>
      )}
      <Link to="/welcome" className="text-center font-extrabold text-ink-soft">Create or join another group</Link>
    </main>
  )
}
