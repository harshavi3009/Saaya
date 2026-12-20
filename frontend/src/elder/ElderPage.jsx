import React, { useState, useEffect, useCallback, useRef } from 'react'
import { Link } from 'react-router-dom'
import GroupGate from '../shared/GroupGate.jsx'
import { elderNow, elderToday, markDone, sos } from '../shared/api.js'
import { useLive } from '../shared/live.js'
import { Ambient, Wordmark } from '../shared/ui'
import useNight from '../shared/useNight.js'
import NowCard from './NowCard'
import WhatsToday from './WhatsToday'
import SOSButton from './SOSButton'
import SOSConfirmModal from './SOSConfirmModal'
import LanguageToggle from './LanguageToggle'
import ConnectionStatus from './ConnectionStatus'

const REFRESH_MS = 10000   // Elder Mode rules: elderNow every 10 s (plus live updates)
const DONE_SHOW_MS = 3000  // big green "Done ✓" for 3 s

const TEXTS = {
  en: {
    title: "Ma's Care",
    whatsToday: "What's today?",
    sos: "SOS",
    loading: "Loading...",
    error: "Could not load tasks",
    retry: "Try again",
    noTasks: "All done for now.",
    allDoneToday: "All tasks for today are done.",
    todayIntro: "Today's tasks:",
    timeFor: (title) => `Time for ${title}.`,
    wellDone: "Well done.",
    doneFailed: "That didn't work. Please press Done again.",
    helpComing: "Help is on the way. Your family has been told.",
    sosFailed: "Could not send. Please call your family.",
    tapToStart: "Tap anywhere to start",
  },
  hi: {
    title: "माँ की देखभाल",
    whatsToday: "आज क्या है?",
    sos: "आपातकाल",
    loading: "लोड हो रहा है...",
    error: "टास्क लोड नहीं हो सके",
    retry: "फिर से कोशिश करें",
    noTasks: "अभी के लिए सब पूरा!",
    allDoneToday: "आज के सभी काम पूरे हो गए!",
    todayIntro: "आज के काम:",
    timeFor: (title) => `${title} का समय हो गया है।`,
    wellDone: "शाबाश!",
    doneFailed: "नहीं हुआ। कृपया फिर से पूरा दबाएँ।",
    helpComing: "मदद आ रही है। परिवार को बता दिया गया है।",
    sosFailed: "नहीं भेज सके। कृपया परिवार को फ़ोन करें।",
    tapToStart: "शुरू करने के लिए कहीं भी छुएँ",
  },
}

// Short gentle chime (Web Audio, no sound file needed)
let audioCtx = null
function chime() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)()
    const t0 = audioCtx.currentTime
    ;[880, 660].forEach((freq, i) => {
      const osc = audioCtx.createOscillator()
      const gain = audioCtx.createGain()
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, t0 + i * 0.35)
      gain.gain.exponentialRampToValueAtTime(0.3, t0 + i * 0.35 + 0.03)
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.35 + 0.3)
      osc.connect(gain).connect(audioCtx.destination)
      osc.start(t0 + i * 0.35)
      osc.stop(t0 + i * 0.35 + 0.32)
    })
  } catch { /* no audio: read-aloud still works */ }
}

// Elder Mode: only on a phone the group admin accepted as "elder" (it stays signed in).
export default function ElderPage() {
  return <GroupGate need="elder"><ElderScreen /></GroupGate>
}

function ElderScreen() {
  useNight()
  const [lang, setLang] = useState('en')
  const [nowTask, setNowTask] = useState(null)
  const [nextTask, setNextTask] = useState(null)
  const [todayTasks, setTodayTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)       // nothing loaded yet and the server can't be reached
  const [online, setOnline] = useState(true)
  const [justDone, setJustDone] = useState(null)    // task shown green for 3 s after Done
  const [message, setMessage] = useState(null)      // short big message (SOS sent, errors)
  const [showWhatsToday, setShowWhatsToday] = useState(false)
  const [showSOSConfirm, setShowSOSConfirm] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [started, setStarted] = useState(false)     // browsers allow sound only after a first tap
  const announced = useRef('')                      // "taskId:step" already read aloud
  const hasData = useRef(false)                     // loaded at least once (keep showing it if offline)
  const langRef = useRef(lang)
  langRef.current = lang
  const t = TEXTS[lang]
  const meds = todayTasks.filter((x) => x.kind === 'medicine' && x.status !== 'cancelled' && x.id !== (justDone || nowTask)?.id)

  const speak = useCallback((text) => {
    if (!('speechSynthesis' in window) || !text) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = langRef.current === 'hi' ? 'hi-IN' : 'en-IN'
    u.rate = 0.9
    u.onstart = () => setSpeaking(true)
    u.onend = () => setSpeaking(false)
    u.onerror = () => setSpeaking(false)
    window.speechSynthesis.speak(u)
  }, [])

  const refresh = useCallback(async () => {
    try {
      const [now, today] = await Promise.all([elderNow(), elderToday()])
      setNowTask(now.now || null)
      setNextTask(now.next || null)
      setTodayTasks(today || [])
      hasData.current = true
      setOnline(true)
      setFailed(false)
    } catch (e) {
      console.error('Elder Mode: could not reach the server', e)
      setOnline(false)
      setFailed(!hasData.current)   // keep showing the last data if we have it
    } finally {
      setLoading(false)
    }
  }, [])

  // first load + every 10 s
  useEffect(() => {
    refresh()
    const id = setInterval(refresh, REFRESH_MS)
    return () => clearInterval(id)
  }, [refresh])

  // live updates: any task change, reminder, alert or SOS -> reload
  useLive((msg) => {
    if (msg.kind === 'task' || msg.kind === 'alert' ||
        (msg.kind === 'event' && msg.event && (msg.event.type?.startsWith('task.') || msg.event.type === 'sos'))) {
      refresh()
    }
  })

  // Reminder: when the current task is "reminding", chime + read it aloud once per ladder step
  useEffect(() => {
    if (!nowTask || nowTask.status !== 'reminding') return
    const key = `${nowTask.id}:${nowTask.esc_step}`
    if (announced.current === key) return
    announced.current = key
    chime()
    const notes = nowTask.notes ? ` ${nowTask.notes}.` : ''
    setTimeout(() => speak(`${TEXTS[langRef.current].timeFor(nowTask.title)}${notes}`), 700)
  }, [nowTask, speak])

  const showMessage = (text) => {
    setMessage(text)
    speak(text)
    setTimeout(() => setMessage(null), 4000)
  }

  const handleTaskDone = async (taskId) => {
    const task = nowTask?.id === taskId ? nowTask : null
    try {
      await markDone(taskId, { by: 'ma', source: 'elder' })
      if (task) setJustDone({ ...task, status: 'done' })
      speak(t.wellDone)
      setTimeout(() => { setJustDone(null); refresh() }, DONE_SHOW_MS)
    } catch (e) {
      console.error('Failed to mark done:', e)
      showMessage(t.doneFailed)
    }
  }

  const handleSOS = async () => {
    setShowSOSConfirm(false)
    try {
      await sos('ma')
      showMessage(t.helpComing)
    } catch (e) {
      console.error('SOS failed:', e)
      showMessage(t.sosFailed)
    }
  }

  const speakToday = () => {
    const left = todayTasks.filter((x) => x.status === 'pending' || x.status === 'reminding')
    if (todayTasks.length === 0) return speak(t.noTasks)
    if (left.length === 0) return speak(t.allDoneToday)
    speak(`${t.todayIntro} ${left.map((x) => x.title).join(', ')}`)
  }

  const openWhatsToday = () => {
    setShowWhatsToday(true)
    speakToday()
  }

  const start = () => {
    setStarted(true)
    // unlock audio + speech on this device (must happen inside a tap)
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)()
      audioCtx.resume()
    } catch { /* ignore */ }
    if ('speechSynthesis' in window) window.speechSynthesis.speak(new SpeechSynthesisUtterance(''))
    announced.current = ''   // read the current reminder (if any) now that sound works
    if (nowTask?.status === 'reminding') setNowTask({ ...nowTask })
  }

  return (
    <div className="elder-mode min-h-screen flex flex-col relative">
      <Ambient />
      {!started && (
        <button onClick={start}
          className="fixed inset-0 z-[60] bg-[#0d0d11]/95 text-white flex flex-col items-center justify-center gap-8 p-8 text-center night">
          <Wordmark size={56} />
          <span className="font-display text-4xl font-extrabold leading-tight max-w-xs">{t.tapToStart}</span>
          <span className="w-20 h-20 rounded-full bg-accent text-ink flex items-center justify-center animate-pulse-ring">
            <svg width="38" height="38" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
          </span>
        </button>
      )}

      <div className="w-full max-w-xl mx-auto flex-1 flex flex-col">
        <header className="px-5 pt-5 pb-3 flex items-center justify-between gap-3 sticky top-0 z-10 backdrop-blur-md">
          <div>
            <Wordmark size={30} mark={false} />
            <h1 className="text-lg font-bold text-muted mt-1">{t.title}</h1>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              <LanguageToggle lang={lang} onChange={setLang} />
              <Link to="/profile" aria-label="Profile" className="press w-12 h-12 rounded-full bg-surface border border-line text-fg flex items-center justify-center">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></svg>
              </Link>
            </div>
            <ConnectionStatus connected={online} reconnecting={false} lang={lang} />
          </div>
        </header>

        <main className="flex-1 px-5 pb-8 flex flex-col gap-5">
          {message && (
            <div className="p-5 rounded-3xl bg-sun text-ink text-2xl font-bold text-center animate-pop" role="status">
              {message}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center h-64 text-muted text-2xl">{t.loading}</div>
          ) : failed ? (
            <div className="text-center py-12">
              <p className="text-2xl">{t.error}</p>
              <button onClick={() => { setLoading(true); refresh() }}
                className="press mt-6 min-h-16 px-10 bg-accent text-ink rounded-full">
                <span className="text-2xl font-bold">{t.retry}</span>
              </button>
            </div>
          ) : (
            <>
              <NowCard
                task={justDone || nowTask}
                nextTask={nextTask}
                onDone={handleTaskDone}
                speaking={speaking}
                lang={lang}
              />

              {meds.length > 0 && (
                <section className="rounded-[2.5rem] bg-surface border border-line p-5 flex flex-col gap-3" aria-label={lang === 'hi' ? 'आज की दवाएँ' : "Today's medicines"}>
                  <h2 className="font-display text-2xl font-extrabold">{lang === 'hi' ? 'आज की दवाएँ' : "Today's medicines"}</h2>
                  {meds.map((m) => {
                    const done = m.status === 'done'
                    return (
                      <button key={m.id} disabled={done} onClick={() => handleTaskDone(m.id)} aria-pressed={done}
                        className={`press flex items-center gap-4 rounded-full min-h-20 pl-3 pr-6 text-left transition-colors duration-500 ${done ? 'bg-mint text-ink' : 'bg-lilac text-ink'}`}>
                        <span className={`w-14 h-14 rounded-full border-4 border-ink flex items-center justify-center shrink-0 transition-all duration-500 ${done ? 'bg-ink scale-105' : ''}`}>
                          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={done ? '#b9f2d6' : 'rgba(21,18,31,.35)'} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className={`block text-2xl font-extrabold leading-tight truncate ${done ? 'line-through opacity-70' : ''}`}>{m.title}</span>
                          <span className="block text-lg font-semibold text-ink/70">{new Date(m.due_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {done ? (lang === 'hi' ? 'ले ली' : 'Taken') : (lang === 'hi' ? 'छूकर टिक करें' : 'Tap to tick')}</span>
                        </span>
                      </button>
                    )
                  })}
                </section>
              )}

              <button
                onClick={openWhatsToday}
                className="press w-full min-h-20 px-6 rounded-full bg-surface border-2 border-line text-fg flex items-center justify-between"
              >
                <span className="font-display text-3xl font-extrabold">{t.whatsToday}</span>
                <span className="w-12 h-12 rounded-full bg-accent text-ink flex items-center justify-center"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg></span>
              </button>

              <SOSButton onPress={() => setShowSOSConfirm(true)} lang={lang} texts={t} />

              {showWhatsToday && (
                <WhatsToday
                  tasks={todayTasks}
                  lang={lang}
                  onClose={() => { window.speechSynthesis?.cancel(); setShowWhatsToday(false) }}
                  onSpeak={speakToday}
                  onDone={handleTaskDone}
                />
              )}
            </>
          )}
        </main>
      </div>

      {showSOSConfirm && (
        <SOSConfirmModal lang={lang} texts={t} onConfirm={handleSOS} onCancel={() => setShowSOSConfirm(false)} />
      )}
    </div>
  )
}
