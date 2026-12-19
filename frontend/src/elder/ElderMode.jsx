import React, { useState, useEffect, useRef, useCallback } from 'react'
import { api } from '../api/api'
import NowCard from './NowCard'
import WhatsToday from './WhatsToday'
import SOSButton from './SOSButton'
import LanguageToggle from './LanguageToggle'

const TEXTS = {
  en: {
    title: "Ma's Care",
    whatsToday: "What's today?",
    sos: "SOS",
    loading: "Loading...",
    error: "Could not load tasks",
    noTasks: "All done for now!",
  },
  hi: {
    title: "माँ की देखभाल",
    whatsToday: "आज क्या है?",
    sos: "आपातकाल",
    loading: "लोड हो रहा है...",
    error: "टास्क लोड नहीं हो सके",
    noTasks: "अभी के लिए सब पूरा!",
  },
}

export default function ElderMode() {
  const [lang, setLang] = useState('en')
  const [nowTask, setNowTask] = useState(null)
  const [nextTask, setNextTask] = useState(null)
  const [todayTasks, setTodayTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showWhatsToday, setShowWhatsToday] = useState(false)
  const [showSOSConfirm, setShowSOSConfirm] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const wsRef = useRef(null)
  const speakQueueRef = useRef([])

  const t = TEXTS[lang]

  // Initialize WebSocket for live updates
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const wsUrl = `${protocol}//${window.location.host}/ws`
    wsRef.current = new WebSocket(wsUrl)

    wsRef.current.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data)
        handleWSMessage(msg)
      } catch (e) {
        console.warn('WS parse error', e)
      }
    }

    wsRef.current.onclose = () => {
      // Reconnect after 3 seconds
      setTimeout(() => {
        if (wsRef.current?.readyState === WebSocket.CLOSED) {
          window.location.reload()
        }
      }, 3000)
    }

    return () => wsRef.current?.close()
  }, [])

  const handleWSMessage = useCallback((msg) => {
    if (msg.kind === 'task' && msg.task) {
      // Task updated - refetch elder now/today
      fetchElderNow()
      fetchElderToday()
    } else if (msg.kind === 'event' && msg.event) {
      const event = msg.event
      if (event.type === 'task.reminded' && event.task_id === nowTask?.id) {
        // Task entered reminding state - trigger read-aloud
        speakTask(nowTask)
      }
    } else if (msg.kind === 'alert' && msg.to?.includes('ma')) {
      // Alert for elder - could show visual indicator
      fetchElderNow()
    }
  }, [nowTask?.id])

  const fetchElderNow = async () => {
    try {
      const data = await api.getElderNow()
      setNowTask(data.now || null)
      setNextTask(data.next || null)
    } catch (e) {
      console.error('Failed to fetch elder now:', e)
    }
  }

  const fetchElderToday = async () => {
    try {
      const tasks = await api.getElderToday()
      setTodayTasks(tasks)
      setLoading(false)
    } catch (e) {
      console.error('Failed to fetch elder today:', e)
      setError(t.error)
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchElderNow()
    fetchElderToday()
  }, [])

  const handleTaskDone = async (taskId) => {
    try {
      await api.markTaskDone(taskId, 'ma', 'app')
      // Optimistic update
      setNowTask(prev => prev?.id === taskId ? { ...prev, status: 'done', done_at: new Date().toISOString(), done_by: 'ma' } : prev)
      fetchElderNow()
      fetchElderToday()
      // Speak confirmation
      speak(`${t.noTasks} Task marked done.`)
    } catch (e) {
      console.error('Failed to mark done:', e)
    }
  }

  const speak = (text) => {
    if ('speechSynthesis' in window) {
      // Cancel any ongoing speech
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
      {/* Header */}
      <header className="bg-white border-b border-saaya-200 px-4 py-3 flex items-center justify-between sticky top-0 z-10">
        <h1 className="text-xl font-semibold text-saaya-800">{t.title}</h1>
        <div className="flex items-center gap-3">
          <LanguageToggle lang={lang} onChange={setLang} />
          <SOSButton 
            onPress={() => setShowSOSConfirm(true)} 
            lang={lang}
            texts={t}
          />
        </div>
      </header>

      {/* Main Content */}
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
            {/* Now Card - Current/Next Task */}
            <NowCard
              task={nowTask}
              nextTask={nextTask}
              onDone={handleTaskDone}
              speaking={speaking}
              lang={lang}
            />

            {/* What's Today Button */}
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

            {/* What's Today Modal */}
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

      {/* SOS Confirmation Modal */}
      {showSOSConfirm && (
        <SOSConfirmModal
          lang={lang}
          texts={t}
          onConfirm={() => {
            api.triggerSOS('ma')
            setShowSOSConfirm(false)
          }}
          onCancel={() => setShowSOSConfirm(false)}
        />
      )}
    </div>
  )
}