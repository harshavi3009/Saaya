import React, { useState, useEffect, useCallback, useRef } from 'react'
import { Link } from 'react-router-dom'
import GroupGate from '../shared/GroupGate.jsx'
import { elderNow, elderToday, markDone, sos } from '../shared/api.js'
import { useLive } from '../shared/live.js'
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
    noTasks: "All done for now!",
    allDoneToday: "All tasks for today are done!",
    todayIntro: "Today's tasks:",
    timeFor: (title) => `Time for ${title}.`,
    wellDone: "Well done!",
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
    <div className="elder-mode min-h-screen bg-page flex flex-col">
      {!started && (
        <button onClick={start}
          className="fixed inset-0 z-[60] bg-ink/90 text-white flex items-center justify-center p-8 text-center">
          <span className="text-3xl font-bold">{t.tapToStart}</span>
        </button>
      )}

      <header className="bg-white border-b border-line px-4 py-3 flex items-center justify-between sticky top-0 z-10">
        <h1 className="text-2xl font-bold text-ink">{t.title}</h1>
        <div className="flex items-center gap-3">
          <ConnectionStatus connected={online} reconnecting={false} lang={lang} />
          <LanguageToggle lang={lang} onChange={setLang} />
          <SOSButton onPress={() => setShowSOSConfirm(true)} lang={lang} texts={t} />
          <Link to="/profile" aria-label="Profile" className="w-11 h-11 rounded-full bg-lilac-soft flex items-center justify-center text-xl">👤</Link>
        </div>
      </header>

      <main className="flex-1 p-4 overflow-y-auto">
        {message && (
          <div className="mb-4 p-5 rounded-2xl bg-sun-soft text-ink text-2xl font-semibold text-center animate-pop" role="status">
            {message}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center h-64 text-muted text-2xl">{t.loading}</div>
        ) : failed ? (
          <div className="text-center py-12 text-ink">
            <p className="text-2xl">{t.error}</p>
            <button onClick={() => { setLoading(true); refresh() }}
              className="mt-6 px-8 py-4 bg-ink text-white rounded-xl">
              <span className="text-3xl">{t.retry}</span>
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

            <button
              onClick={openWhatsToday}
              className="w-full mt-6 py-5 px-6 rounded-2xl bg-white border-2 border-line text-ink shadow-sm"
            >
              <span className="text-3xl font-semibold">{t.whatsToday}</span>
            </button>

            {showWhatsToday && (
              <WhatsToday
                tasks={todayTasks}
                lang={lang}
                onClose={() => { window.speechSynthesis?.cancel(); setShowWhatsToday(false) }}
                onSpeak={speakToday}
              />
            )}
          </>
        )}
      </main>

      {showSOSConfirm && (
        <SOSConfirmModal lang={lang} texts={t} onConfirm={handleSOS} onCancel={() => setShowSOSConfirm(false)} />
      )}
    </div>
  )
}
