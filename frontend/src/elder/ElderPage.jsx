import React, { useState, useEffect, useCallback, useRef } from 'react'
import { elderNow, elderToday, markDone, sos } from '../shared/api.js'
import { useLive } from '../shared/live.js'
import NowCard from './NowCard'
import WhatsToday from './WhatsToday'
import SOSButton from './SOSButton'
import LanguageToggle from './LanguageToggle'
import ConnectionStatus from './ConnectionStatus'

const TEXTS = {
  en: {
    title: "Ma's Care",
    whatsToday: "What's today?",
    sos: "SOS",
    loading: "Loading...",
    error: "Could not load tasks",
    noTasks: "All done for now!",
    offline: "Offline - showing cached data",
    reconnecting: "Reconnecting...",
  },
  hi: {
    title: "माँ की देखभाल",
    whatsToday: "आज क्या है?",
    sos: "आपातकाल",
    loading: "लोड हो रहा है...",
    error: "टास्क लोड नहीं हो सके",
    noTasks: "अभी के लिए सब पूरा!",
    offline: "ऑफलाइन - कैश्ड डेटा दिखा रहे हैं",
    reconnecting: "पुनः कनेक्ट हो रहा है...",
  },
}

export default function ElderPage() {
  const [lang, setLang] = useState('en')
  const [nowTask, setNowTask] = useState(null)
  const [nextTask, setNextTask] = useState(null)
  const [todayTasks, setTodayTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showWhatsToday, setShowWhatsToday] = useState(false)
  const [showSOSConfirm, setShowSOSConfirm] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [wsConnected, setWsConnected] = useState(true) // useLive handles reconnection
  const cachedDataRef = useRef({ nowTask: null, nextTask: null, todayTasks: [] })

  const t = TEXTS[lang]

  // Use main's useLive hook for WebSocket
  useLive(useCallback((msg) => {
    if (msg.kind === 'task' && msg.task) {
      fetchElderNow()
      fetchElderToday()
    } else if (msg.kind === 'event' && msg.event) {
      const event = msg.event
      if (event.type === 'task.reminded' && event.task_id === nowTask?.id) {
        speakTask(nowTask)
      }
    } else if (msg.kind === 'alert' && msg.to?.includes('ma')) {
      fetchElderNow()
    }
  }, [nowTask?.id]))

  const fetchElderNow = async () => {
    try {
      const data = await elderNow()
      const now = data.now || null
      const next = data.next || null
      setNowTask(now)
      setNextTask(next)
      cachedDataRef.current.nowTask = now
      cachedDataRef.current.nextTask = next
    } catch (e) {
      console.error('Failed to fetch elder now:', e)
      if (cachedDataRef.current.nowTask) {
        setNowTask(cachedDataRef.current.nowTask)
        setNextTask(cachedDataRef.current.nextTask)
      }
    }
  }

  const fetchElderToday = async () => {
    try {
      const tasks = await elderToday()
      setTodayTasks(tasks)
      cachedDataRef.current.todayTasks = tasks
      setLoading(false)
      setError(null)
    } catch (e) {
      console.error('Failed to fetch elder today:', e)
      if (cachedDataRef.current.todayTasks.length > 0) {
        setTodayTasks(cachedDataRef.current.todayTasks)
        setLoading(false)
        setError(t.offline)
      } else {
        setError(t.error)
        setLoading(false)
      }
    }
  }

  useEffect(() => {
    fetchElderNow()
    fetchElderToday()
  }, [])

  const handleTaskDone = async (taskId) => {
    try {
      await markDone(taskId, { by: 'ma', source: 'app' })
      setNowTask(prev => prev?.id === taskId ? { ...prev, status: 'done', done_at: new Date().toISOString(), done_by: 'ma' } : prev)
      fetchElderNow()
      fetchElderToday()
      speak(`${t.noTasks} Task marked done.`)
    } catch (e) {
      console.error('Failed to mark done:', e)
    }
  }

  const speak = (text) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = lang === 'hi' ? 'hi-IN' : 'en-IN'
      utterance.rate = 0.9
      utterance.pitch = 1
      utterance.volume = 1
      utterance.onstart = () => setSpeaking(true)
      utterance.onend = () => setSpeaking(false)
      utterance.onerror = () => setSpeaking(false)
      window.speechSynthesis.speak(utterance)
    }
  }

  const speakTask = (task) => {
    if (!task) return
    const taskText = lang === 'hi' 
      ? `${task.title}, ${task.notes || ''}`.trim()
      : `${task.title}${task.notes ? `, ${task.notes}` : ''}`
    speak(taskText)
  }

  const speakToday = () => {
    if (todayTasks.length === 0) {
      speak(t.noTasks)
      return
    }
    const pendingTasks = todayTasks.filter(t => t.status === 'pending' || t.status === 'reminding')
    if (pendingTasks.length === 0) {
      speak(lang === 'hi' ? 'आज के सभी काम पूरे हो गए!' : 'All tasks for today are done!')
      return
    }
    const intro = lang === 'hi' ? 'आज के काम:' : "Today's tasks:"
    const taskList = pendingTasks.map(t => t.title).join(', ')
    speak(`${intro} ${taskList}`)
  }

  const toggleWhatsToday = () => {
    setShowWhatsToday(!showWhatsToday)
    if (!showWhatsToday) {
      speakToday()
    }
  }

  return (
    <div className="elder-mode min-h-screen bg-saaya-50 flex flex-col">
      <header className="bg-white border-b border-saaya-200 px-4 py-3 flex items-center justify-between sticky top-0 z-10">
        <h1 className="text-xl font-semibold text-saaya-800">{t.title}</h1>
        <div className="flex items-center gap-3">
          <ConnectionStatus connected={wsConnected} reconnecting={false} lang={lang} />
          <LanguageToggle lang={lang} onChange={setLang} />
          <SOSButton 
            onPress={() => setShowSOSConfirm(true)} 
            lang={lang}
            texts={t}
          />
        </div>
      </header>

      <main className="flex-1 p-4 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center h-64 text-saaya-500 text-lg">
            {t.loading}
          </div>
        ) : error ? (
          <div className="text-center py-12 text-saaya-600">
            <p className="text-lg">{t.error}</p>
            <button 
              onClick={() => { setError(null); setLoading(true); fetchElderToday(); }}
              className="mt-4 px-6 py-2 bg-saaya-500 text-white rounded-lg"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            <NowCard
              task={nowTask}
              nextTask={nextTask}
              onDone={handleTaskDone}
              speaking={speaking}
              lang={lang}
            />

            <button
              onClick={toggleWhatsToday}
              className={`w-full mt-6 py-4 px-6 rounded-2xl text-lg font-medium transition-all ${
                showWhatsToday 
                  ? 'bg-saaya-600 text-white' 
                  : 'bg-white border-2 border-saaya-300 text-saaya-700 shadow-sm'
              }`}
              aria-pressed={showWhatsToday}
            >
              {t.whatsToday}
            </button>

            {showWhatsToday && (
              <WhatsToday
                tasks={todayTasks}
                lang={lang}
                onClose={() => setShowWhatsToday(false)}
                onSpeak={speakToday}
              />
            )}
          </>
        )}
      </main>

      {showSOSConfirm && (
        <SOSConfirmModal
          lang={lang}
          texts={t}
          onConfirm={() => {
            sos('ma')
            setShowSOSConfirm(false)
          }}
          onCancel={() => setShowSOSConfirm(false)}
        />
      )}
    </div>
  )
}