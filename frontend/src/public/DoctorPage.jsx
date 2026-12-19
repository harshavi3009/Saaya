import React, { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { doctorSummary } from '../shared/api.js'

const TEXTS = {
  en: { 
    title: 'Doctor Summary', 
    period: 'Period', 
    adherence: 'Medication Adherence', 
    taken: 'Taken', 
    missed: 'Missed', 
    readings: 'Vital Readings', 
    bp: 'Blood Pressure', 
    sugar: 'Blood Sugar', 
    medicines: 'Current Medicines', 
    questions: 'Family Questions',
    expires: 'Expires',
    expired: 'This link has expired',
    loading: 'Loading...',
    error: 'Could not load summary'
  },
  hi: { 
    title: 'डॉक्टर सारांश', 
    period: 'अवधि', 
    adherence: 'दवा पालन', 
    taken: 'ली गई', 
    missed: 'छूटी', 
    readings: 'वाइटल रीडिंग', 
    bp: 'ब्लड प्रेशर', 
    sugar: 'ब्लड शुगर', 
    medicines: 'वर्तमान दवाएं', 
    questions: 'परिवार के सवाल',
    expires: 'समाप्त',
    expired: 'यह लिंक समाप्त हो चुका है',
    loading: 'लोड हो रहा है...',
    error: 'सारांश लोड नहीं हो सका'
  },
}

export default function DoctorPage() {
  const { token } = useParams()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [expired, setExpired] = useState(false)
  const [lang, setLang] = useState('en')

  useEffect(() => {
    doctorSummary(token)
      .then(setData)
      .catch((e) => {
        if (e.message.includes('410') || e.message.includes('expired')) {
          setExpired(true)
        } else {
          setError(true)
        }
      })
      .finally(() => setLoading(false))
  }, [token])

  const t = TEXTS[lang]

  if (loading) {
    return (
      <div className="min-h-screen bg-saaya-50 flex items-center justify-center p-4">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-saaya-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-saaya-600">{t.loading}</p>
        </div>
      </div>
    )
  }

  if (expired) {
    return (
      <div className="min-h-screen bg-saaya-50 flex items-center justify-center p-4">
        <div className="max-w-md mx-auto text-center p-8 bg-white rounded-2xl border border-red-200">
          <div className="w-20 h-20 mx-auto mb-4 bg-red-100 rounded-full flex items-center justify-center">
            <svg className="w-10 h-10 text-red-600" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-red-700 mb-2">{t.expired}</h1>
          <p className="text-saaya-600">This doctor access link has expired. Please request a new one from the family.</p>
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-saaya-50 flex items-center justify-center p-4">
        <div className="text-center">
          <p className="text-red-600">{t.error}</p>
        </div>
      </div>
    )
  }

  const printPage = () => window.print()

  const formatDate = (iso) => new Date(iso).toLocaleDateString()

  return (
    <div className="min-h-screen bg-white p-4 md:p-8">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <header className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-saaya-800">{t.title}</h1>
            <p className="text-saaya-500">{data.elder?.name || 'Patient'}</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setLang(l => l === 'en' ? 'hi' : 'en')} className="px-3 py-1 bg-saaya-100 text-saaya-700 rounded-lg text-sm font-medium">
              {lang === 'en' ? 'हिंदी' : 'EN'}
            </button>
            <button onClick={printPage} className="px-4 py-2 bg-saaya-500 text-white rounded-lg font-medium hover:bg-saaya-600">
              Print
            </button>
          </div>
        </header>

        {/* Period & Expiry */}
        <div className="bg-saaya-50 border border-saaya-200 rounded-xl p-4 mb-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-saaya-500">{t.period}</p>
              <p className="font-medium text-saaya-900">
                {data.period?.start ? `${formatDate(data.period.start)} - ${formatDate(data.period.end)}` : 'Recent period'}
              </p>
            </div>
            <div>
              <p className="text-saaya-500">{t.expires}</p>
              <p className="font-medium text-saaya-900">{data.expires_at ? formatDate(data.expires_at) : 'N/A'}</p>
            </div>
          </div>
        </div>

        {/* Adherence */}
        <section className="mb-6">
          <h2 className="text-lg font-semibold text-saaya-800 mb-3 flex items-center gap-2">
            <span>📊</span> {t.adherence}
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <StatCard label={t.taken} value={data.adherence?.taken || 0} color="green" icon="✅" />
            <StatCard label={t.missed} value={data.adherence?.missed || 0} color="red" icon="❌" />
          </div>
          {data.adherence && data.adherence.taken + data.adherence.missed > 0 && (
            <div className="mt-3 h-3 bg-saaya-200 rounded-full overflow-hidden">
              <div className="h-full bg-green-500 rounded-full transition-all" style={{ width: `${(data.adherence.taken / (data.adherence.taken + data.adherence.missed)) * 100}%` }}></div>
            </div>
          )}
        </section>

        {/* Readings */}
        <section className="mb-6">
          <h2 className="text-lg font-semibold text-saaya-800 mb-3 flex items-center gap-2">
            <span>📈</span> {t.readings}
          </h2>
          <div className="grid grid-cols-2 gap-4">
            {data.readings?.bp && (
              <ReadingCard label={t.bp} values={data.readings.bp} unit="mmHg" color="red" />
            )}
            {data.readings?.sugar && (
              <ReadingCard label={t.sugar} values={data.readings.sugar} unit="mg/dL" color="orange" />
            )}
          </div>
        </section>

        {/* Medicines */}
        <section className="mb-6">
          <h2 className="text-lg font-semibold text-saaya-800 mb-3 flex items-center gap-2">
            <span>💊</span> {t.medicines}
          </h2>
          <div className="space-y-2">
            {data.medicines?.length ? (
              data.medicines.map((med, i) => (
                <div key={i} className="p-4 bg-saaya-50 border border-saaya-200 rounded-xl">
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-saaya-900">{med.name}</p>
                    <span className="text-sm text-saaya-600">{med.when}</span>
                  </div>
                  <div className="mt-1 text-sm text-saaya-500">
                    Adherence: {med.taken || 0}/{med.total || 0} doses
                  </div>
                </div>
              ))
            ) : (
              <p className="text-saaya-500 py-4 text-center">No medicine data</p>
            )}
          </div>
        </section>

        {/* Family Questions */}
        {data.family_questions?.length > 0 && (
          <section className="mb-6">
            <h2 className="text-lg font-semibold text-saaya-800 mb-3 flex items-center gap-2">
              <span>❓</span> {t.questions}
            </h2>
            <div className="space-y-2">
              {data.family_questions.map((q, i) => (
                <div key={i} className="p-4 bg-amber-50 border border-amber-200 rounded-xl">
                  <p className="text-saaya-800">{q}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Footer */}
        <footer className="mt-10 pt-6 border-t border-saaya-200 text-center text-sm text-saaya-500">
          <p>Generated by Saaya • {new Date().toLocaleDateString()}</p>
          <p className="mt-1">This summary is for clinical reference only</p>
        </footer>
      </div>
    </div>
  )
}

function StatCard({ label, value, color, icon }) {
  return (
    <div className={`p-4 rounded-xl bg-${color}-50 border border-${color}-200`}>
      <div className="flex items-center gap-2 mb-1">
        <span>{icon}</span>
        <p className="text-sm text-saaya-600">{label}</p>
      </div>
      <p className={`text-3xl font-bold text-${color}-700`}>{value}</p>
    </div>
  )
}

function ReadingCard({ label, values, unit, color }) {
  const latest = values[values.length - 1]
  const avg = values.length > 0 
    ? (values.reduce((a, b) => a + (b.sys || b.mg_dl || b.value || 0), 0) / values.length).toFixed(1)
    : 'N/A'

  return (
    <div className="p-4 rounded-xl bg-saaya-50 border border-saaya-200">
      <p className="text-sm text-saaya-500 mb-1">{label}</p>
      <p className="text-2xl font-bold text-saaya-900">
        {latest?.sys ? `${latest.sys}/${latest.dia}` : latest?.mg_dl ? latest.mg_dl : latest?.value}
        <span className="text-base font-normal text-saaya-500 ml-1">{unit}</span>
      </p>
      <p className="text-xs text-saaya-500 mt-1">Avg: {avg} {unit}</p>
    </div>
  )
}