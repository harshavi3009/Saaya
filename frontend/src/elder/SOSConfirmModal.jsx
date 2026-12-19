import React, { useEffect } from 'react'

export default function SOSConfirmModal({ lang, texts, onConfirm, onCancel }) {
  useEffect(() => {
    // Auto-speak the SOS confirmation
    if ('speechSynthesis' in window) {
      const text = lang === 'hi' 
        ? 'आपातकालीन बटन दबाया गया। पुष्टि करने के लिए हाँ दबाएं, रद्द करने के लिए नहीं।'
        : 'SOS button pressed. Press yes to confirm, no to cancel.'
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = lang === 'hi' ? 'hi-IN' : 'en-IN'
      utterance.rate = 0.9
      window.speechSynthesis.speak(utterance)
    }
  }, [lang])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl text-center">
        {/* Warning Icon */}
        <div className="w-20 h-20 mx-auto mb-4 bg-red-100 rounded-full flex items-center justify-center">
          <svg className="w-10 h-10 text-red-600" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>
          </svg>
        </div>

        {/* Title */}
        <h2 className="text-2xl font-bold text-red-700 mb-2">
          {lang === 'hi' ? 'आपातकालीन अलर्ट' : 'Emergency Alert'}
        </h2>

        {/* Message */}
        <p className="text-lg text-ink mb-6">
          {lang === 'hi' 
            ? 'क्या आप वाकई SOS अलर्ट भेजना चाहते हैं? सभी देखभाल करने वालों को तुरंत सूचित किया जाएगा।'
            : 'Are you sure you want to send an SOS alert? All caregivers will be notified immediately.'
          }
        </p>

        {/* Buttons */}
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 py-4 px-4 rounded-xl text-ink bg-lilac-soft hover:bg-lilac-soft transition-colors"
          >
            <span className="text-2xl font-bold">{lang === 'hi' ? 'नहीं, रद्द करें' : 'No, Cancel'}</span>
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 py-4 px-4 rounded-xl text-white bg-red-600 hover:bg-red-700 transition-colors"
          >
            <span className="text-2xl font-bold">{lang === 'hi' ? 'हाँ, SOS भेजें' : 'Yes, Send SOS'}</span>
          </button>
        </div>
      </div>
    </div>
  )
}