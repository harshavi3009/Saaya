import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as api from '../shared/api.js'
import { BackLink, BigButton, Button, CameraIcon, Card, Glyph, MicIcon, Spinner } from '../shared/ui'
import { useFamily } from './FamilyContext.jsx'
import { KINDS, KIND_ICON, dateStr, fmtTime, pad } from './util.js'
import { PEOPLE } from '../shared/person.js'

const inputCls = 'w-full min-h-13 px-4 rounded-2xl border-2 border-line bg-surface font-semibold outline-none focus:border-solid'
const nowLocal = () => { const d = new Date(); return `${dateStr(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}` }
const toIso = (v) => (v.length === 16 ? v + ':00' : v)

export default function AddTaskScreen() {
  const { me } = useFamily()
  const nav = useNavigate()
  const [mode, setMode] = useState('manual') // manual | drafts
  const [drafts, setDrafts] = useState([])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [form, setForm] = useState({ title: '', kind: 'medicine', due: nowLocal(), repeat: 'none', assignee_id: 'ma', notes: '' })
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  // voice
  const [text, setText] = useState('')
  const [lang, setLang] = useState('en-IN')
  const [listening, setListening] = useState(false)
  const rec = useRef()
  const fileRef = useRef()

  const save = async (payload) => { await api.createTask({ ...payload, created_by: me }) }

  const submitManual = async (e) => {
    e.preventDefault()
    if (!form.title.trim()) return setMsg('Please enter a title.')
    setBusy(true); setMsg('')
    try {
      await save({ title: form.title.trim(), kind: form.kind, due_at: toIso(form.due), repeat: form.repeat,
        assignee_id: form.assignee_id, notes: form.notes, source: 'manual' })
      nav('/family/today')
    } catch (err) { setMsg(err.message) }
    setBusy(false)
  }

  const scan = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setBusy(true); setMsg('Reading the photo…')
    try {
      const r = await api.aiReadPhoto(file, 'prescription')
      if (!r.drafts?.length) setMsg('Could not find any tasks in that photo. Try a clearer one.')
      else { setDrafts(r.drafts); setMode('drafts'); setMsg('') }
    } catch (err) { setMsg(`Photo reading failed: ${err.message}`) }
    setBusy(false); e.target.value = ''
  }

  const toggleVoice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) return setMsg('Voice typing is not supported in this browser. Type the note below instead.')
    if (listening) return rec.current?.stop()
    const r = new SR()
    r.lang = lang; r.interimResults = false
    r.onresult = (ev) => setText((t) => (t + ' ' + ev.results[0][0].transcript).trim())
    r.onerror = () => { setListening(false); setMsg('Could not hear that. Try again or type it.') }
    r.onend = () => setListening(false)
    rec.current = r; setListening(true); r.start()
  }

  const sendVoice = async () => {
    if (!text.trim()) return setMsg('Say or type something first.')
    setBusy(true); setMsg('Working it out…')
    try { const r = await api.aiVoiceTask(text.trim(), me); setDrafts([r.draft]); setMode('drafts'); setMsg('') }
    catch (err) { setMsg(`Voice note failed: ${err.message}`) }
    setBusy(false)
  }

  const editDraft = (i, k, v) => setDrafts((l) => l.map((d, j) => (j === i ? { ...d, [k]: v } : d)))
  const confirm = async (i) => {
    setBusy(true)
    try { await save({ ...drafts[i], source: 'ai' }); const left = drafts.filter((_, j) => j !== i); setDrafts(left); if (!left.length) nav('/family/today') }
    catch (err) { setMsg(err.message) }
    setBusy(false)
  }

  if (mode === 'drafts') return (
    <div className="p-5 flex flex-col gap-3">
      <BackLink to="/family/today" /><h1 className="text-3xl font-black">Check these tasks</h1>
      <p className="text-fg-soft text-sm">The AI made these suggestions. Nothing is saved until you confirm.</p>
      {msg && <p className="text-danger text-sm">{msg}</p>}
      {drafts.map((d, i) => (
        <Card key={i} className={d.confidence === 'low' ? 'border-warn' : ''}>
          <div className="flex gap-2 items-center mb-2">
            <span className="text-lilac"><Glyph name={KIND_ICON[d.kind]} size={28} /></span>
            <input className={inputCls} value={d.title} onChange={(e) => editDraft(i, 'title', e.target.value)} aria-label="Title" />
          </div>
          <input type="datetime-local" className={inputCls} value={d.due_at.slice(0, 16)} onChange={(e) => editDraft(i, 'due_at', toIso(e.target.value))} aria-label="Due" />
          <p className="text-sm text-fg-soft mt-2">{d.confidence === 'low' ? 'Not sure: ' : ''}{d.why} · {fmtTime(d.due_at)}</p>
          <div className="flex gap-2 mt-3">
            <Button disabled={busy} onClick={() => confirm(i)} className="flex-1">Confirm</Button>
            <Button variant="secondary" onClick={() => setDrafts((l) => l.filter((_, j) => j !== i))}>Discard</Button>
          </div>
        </Card>
      ))}
      <Button variant="ghost" onClick={() => { setMode('manual'); setDrafts([]) }}>← Back</Button>
    </div>
  )

  return (
    <div className="p-5 flex flex-col gap-4">
      <div className="animate-fade-up"><BackLink to="/family/today" /><h1 className="text-3xl font-black mt-2">Add task</h1></div>
      {busy && <Spinner label={msg || 'Please wait…'} />}
      {!busy && msg && <p className="text-danger text-sm">{msg}</p>}

      <div className="grid grid-cols-2 gap-3">
        <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={scan} />
        <button disabled={busy} onClick={() => fileRef.current.click()} className="press animate-fade-up bg-sun rounded-[1.75rem] p-5 min-h-36 flex flex-col justify-between text-left disabled:opacity-50">
          <span className="w-12 h-12 rounded-full bg-white/70 flex items-center justify-center"><CameraIcon /></span>
          <span><span className="block text-xl font-black leading-tight">Scan photo</span><span className="text-sm font-bold text-ink-soft">Prescription or slip</span></span>
        </button>
        <button disabled={busy} onClick={toggleVoice} className={`press animate-fade-up bg-rose rounded-[1.75rem] p-5 min-h-36 flex flex-col justify-between text-left disabled:opacity-50 ${listening ? 'animate-pulse-ring' : ''}`} style={{ animationDelay: '80ms' }}>
          <span className={`w-12 h-12 rounded-full flex items-center justify-center ${listening ? 'bg-danger text-white' : 'bg-white/70'}`}><MicIcon /></span>
          <span><span className="block text-xl font-black leading-tight">{listening ? 'Listening…' : 'Voice note'}</span><span className="text-sm font-bold text-ink-soft">{listening ? 'Tap to stop' : 'Say it in Hindi or English'}</span></span>
        </button>
      </div>

      <Card tone="lilacSoft" className="flex flex-col gap-3">
        <div className="flex gap-2">
          <select className={inputCls} value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Voice language">
            <option value="en-IN">English</option><option value="hi-IN">हिंदी</option>
          </select>
        </div>
        <textarea className={inputCls + ' py-2'} rows={2} placeholder="Voice note text appears here. You can edit it."
          value={text} onChange={(e) => setText(e.target.value)} />
        <Button disabled={busy || !text.trim()} onClick={sendVoice}>Make a task from this</Button>
      </Card>

      <form onSubmit={submitManual} className="flex flex-col gap-3">
        <h2 className="text-xl font-black">Or fill it in</h2>
        <input className={inputCls} placeholder="Title (e.g. BP tablet)" value={form.title} onChange={set('title')} />
        <div className="grid grid-cols-2 gap-3">
          <select className={inputCls} value={form.kind} onChange={set('kind')}>{KINDS.map((k) => <option key={k} value={k}>{k}</option>)}</select>
          <select className={inputCls} value={form.repeat} onChange={set('repeat')}>
            <option value="none">Once</option><option value="daily">Daily</option><option value="weekly">Weekly</option>
          </select>
        </div>
        <input type="datetime-local" className={inputCls} value={form.due} onChange={set('due')} />
        <select className={inputCls} value={form.assignee_id} onChange={set('assignee_id')}>
          {PEOPLE.map((p) => <option key={p.id} value={p.id}>For {p.name}</option>)}
        </select>
        <input className={inputCls} placeholder="Notes (optional)" value={form.notes} onChange={set('notes')} />
        <BigButton type="submit" disabled={busy}>Save task</BigButton>
      </form>
    </div>
  )
}
