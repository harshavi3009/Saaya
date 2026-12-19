import React, { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { emergency } from '../shared/api.js'
import { QRCodeSVG } from 'qrcode.react'

const TEXTS = {
  en: { 
    title: 'Emergency Info', 
    name: 'Name', 
    age: 'Age', 
    bloodGroup: 'Blood Group', 
    allergies: 'Allergies', 
    medicines: 'Current Medicines', 
    contacts: 'Emergency Contacts', 
    loading: 'Loading...', 
    error: 'Could not load emergency info',
    scanForFull: 'Scan for full info',
  },
  hi: { 
    title: 'आपातकालीन जानकारी', 
    name: 'नाम', 
    age: 'उम्र', 
    bloodGroup: 'ब्लड ग्रुप', 
    allergies: 'एलर्जी', 
    medicines: 'वर्तमान दवाएं', 
    contacts: 'आपातकालीन संपर्क', 
    loading: 'लोड हो रहा है...', 
    error: 'जानकारी लोड नहीं हो सकी',
    scanForFull: 'पूरी जानकारी के लिए स्कैन करें',
  },
}

export default function EmergencyPage() {
  const { elderId } = useParams()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [lang, setLang] = useState('en')

  useEffect(() => {
    emergency(elderId)
      .then(setData)
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [elderId])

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

  // Generate QR code URL for this page
  const qrUrl = `${window.location.origin}/emergency/${elderId}`

  return (
    <div className="min-h-screen bg-white p-4 md:p-8">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <header className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-saaya-800">{t.title}</h1>
            <p className="text-saaya-500">For emergency responders</p>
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

        {/* QR Code Card - Print this separately or show on phone */}
        <div className="bg-saaya-50 border-2 border-saaya-200 rounded-2xl p-6 mb-6 text-center">
          <p className="text-sm text-saaya-600 mb-3">{t.scanForFull}</p>
          <div className="inline-block bg-white p-4 rounded-xl shadow-inner">
            <QRCodeSVG value={qrUrl} size={180} level="M" includeMargin={true} />
          </div>
          <p className="text-xs text-saaya-400 mt-2">{qrUrl}</p>
        </div>

        {/* Emergency Card */}
        <div className="bg-red-50 border-2 border-red-500 rounded-2xl p-6 mb-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 bg-red-500 rounded-xl flex items-center justify-center text-white text-xl font-bold">
              SOS
            </div>
            <div>
              <p className="text-lg font-semibold text-red-700">Emergency Medical Info</p>
              <p className="text-sm text-red-600">Keep this with the patient</p>
            </div>
          </div>
        </div>

        {/* Details */}
        <div className="space-y-6">
          {/* Name & Age */}
          <div className="grid grid-cols-2 gap-4">
            <InfoCard label={t.name} value={data.name} icon="👤" />
            <InfoCard label={t.age} value={`${data.age} years`} icon="🎂" />
          </div>

          {/* Blood Group */}
          <InfoCard label={t.bloodGroup} value={data.blood_group} icon="🩸" highlight />

          {/* Allergies */}
          <InfoCard
            label={t.allergies}
            value={data.allergies?.length ? data.allergies.join(', ') : 'None known'}
            icon="⚠️"
            multiline
          />

          {/* Medicines */}
          <div>
            <h3 className="text-lg font-semibold text-saaya-800 mb-3 flex items-center gap-2">
              <span>💊</span> {t.medicines}
            </h3>
            <div className="space-y-2">
              {data.medicines?.length ? (
                data.medicines.map((med, i) => (
                  <div key={i} className="bg-saaya-50 border border-saaya-200 rounded-xl p-4">
                    <p className="font-medium text-saaya-900">{med.name}</p>
                    <p className="text-sm text-saaya-600">{med.when}</p>
                  </div>
                ))
              ) : (
                <p className="text-saaya-500 py-4 text-center">No current medicines</p>
              )}
            </div>
          </div>

          {/* Contacts */}
          <div>
            <h3 className="text-lg font-semibold text-saaya-800 mb-3 flex items-center gap-2">
              <span>📞</span> {t.contacts}
            </h3>
            <div className="space-y-2">
              {data.contacts?.map((contact, i) => (
                <a key={i} href={`tel:${contact.phone}`} className="flex items-center justify-between p-4 bg-saaya-50 border border-saaya-200 rounded-xl">
                  <div>
                    <p className="font-medium text-saaya-900">{contact.name}</p>
                    <p className="text-sm text-saaya-600">{contact.phone}</p>
                  </div>
                  <svg className="w-6 h-6 text-saaya-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                  </svg>
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="mt-10 pt-6 border-t border-saaya-200 text-center text-sm text-saaya-500">
          <p>Generated by Saaya • {new Date().toLocaleDateString()}</p>
          <p className="mt-1">This is not a substitute for professional medical advice</p>
        </footer>
      </div>
    </div>
  )
}

function InfoCard({ label, value, icon, highlight, multiline }) {
  return (
    <div className={`p-4 rounded-xl ${highlight ? 'bg-red-50 border-2 border-red-200' : 'bg-saaya-50 border border-saaya-200'}`}>
      <p className="text-sm text-saaya-500 mb-1 flex items-center gap-1">
        <span>{icon}</span> {label}
      </p>
      <p className={`font-medium ${highlight ? 'text-red-700 text-xl' : 'text-saaya-900'} ${multiline ? 'whitespace-pre-wrap' : ''}`}>
        {value}
      </p>
    </div>
  )
}