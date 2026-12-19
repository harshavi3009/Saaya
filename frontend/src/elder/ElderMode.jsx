import React, { useState, useEffect, useRef, useCallback } from 'react'
import api, { getApiBase } from '../api/api'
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
  const [wsConnected, setWsConnected] = useState(false)
  const [reconnecting, setReconnecting] = useState(false)
  const wsRef = useRef(null)
  const reconnectTimeoutRef = useRef(null)
  const reconnectAttempts = useRef(0)
  const speakQueueRef = useRef([])
  const cachedDataRef = useRef({ nowTask: null, nextTask: null, todayTasks: [] })

  const t = TEXTS[lang]

  // Build WebSocket URL from API base
  const buildWsUrl = useCallback(() => {
    const apiBase = getApiBase()
    // Convert http(s)://host/api -> ws(s)://host/ws
    const wsProtocol = apiBase.startsWith('https') ? 'wss:' : 'ws:'
    const host = apiBase.replace(/^https?:\/\//, '').replace(/\/api$/, '')
    return `${wsProtocol}//${host}/ws`
  }, [])

  // Initialize WebSocket for live updates with exponential backoff
  const connectWS = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return
    
    const wsUrl = buildWsUrl()
    
    try {
      wsRef.current = new WebSocket(wsUrl)
      
      wsRef.current.onopen = () => {
        console.log('WS connected')
        setWsConnected(true)
        setReconnecting(false)
        reconnectAttempts.current = 0
        // Refetch data on reconnect
        fetchElderNow()
        fetchElderToday()
      }

      wsRef.current.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)
          handleWSMessage(msg)
        } catch (e) {
          console.warn('WS parse error', e)
        }
      }

      wsRef.current.onclose = () => {
        console.log('WS closed')
        setWsConnected(false)
        scheduleReconnect()
      }

      wsRef.current.onerror = (err) => {
        console.warn('WS error', err)
      }
    } catch (e) {
      console.error('WS creation failed', e)
      scheduleReconnect()
    }
  }, [buildWsUrl])

  const scheduleReconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current)
    
    setReconnecting(true)
    const delay = Math.min(1000 * Math.pow(2, reconnectAttempts.current), 30000)
    reconnectAttempts.current += 1
    
    reconnectTimeoutRef.current = setTimeout(() => {
      connectWS()
    }, delay)
  }, [connectWS])

  // Cleanup on unmount
  useEffect(() => {
    connectWS()
    return () => {
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current)
      wsRef.current?.close()
    }
  }, [connectWS])

  // Monitor online/offline
  useEffect(() => {
    const handleOnline = () => connectWS()
    const handleOffline = () => setWsConnected(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [connectWS])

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
      const now = data.now || null
      const next = data.next || null
      setNowTask(now)
      setNextTask(next)
      // Cache successful response
      cachedDataRef.current.nowTask = now
      cachedDataRef.current.nextTask = next
    } catch (e) {
      console.error('Failed to fetch elder now:', e)
      // Use cached data if available
      if (cachedDataRef.current.nowTask) {
        setNowTask(cachedDataRef.current.nowTask)
        setNextTask(cachedDataRef.current.nextTask)
      }
    }
  }

  const fetchElderToday = async () => {
    try {
      const tasks = await api.getElderToday()
      setTodayTasks(tasks)
      cachedDataRef.current.todayTasks = tasks
      setLoading(false)
      setError(null)
    } catch (e) {
      console.error('Failed to fetch elder today:', e)
      // Use cached data if available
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
          <ConnectionStatus connected={wsConnected} reconnecting={reconnecting} lang={lang} />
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