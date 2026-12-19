import React, { useEffect } from 'react'
import { Glyph } from '../shared/ui'

export default function SOSConfirmModal({ lang, texts, onConfirm, onCancel }) {
  useEffect(() => {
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-surface border border-line rounded-[2.5rem] max-w-md w-full p-7 text-center animate-pop">
        <div className="w-24 h-24 mx-auto mb-4 bg-danger text-white rounded-full flex items-center justify-center animate-pulse-ring"><Glyph name="lifebuoy" size={54} /></div>
        <h2 className="text-4xl font-extrabold mb-3">{lang === 'hi' ? 'मदद भेजें?' : 'Send help?'}</h2>
        <p className="text-xl text-fg-soft mb-7 leading-snug">
          {lang === 'hi' ? 'सभी देखभाल करने वालों को तुरंत सूचित किया जाएगा।' : 'Everyone in the family will be told right away.'}
        </p>
        <div className="flex flex-col gap-3">
          <button onClick={onConfirm} className="press min-h-20 rounded-full bg-danger text-white text-3xl font-extrabold">{lang === 'hi' ? 'हाँ, मदद भेजें' : 'Yes, send help'}</button>
          <button onClick={onCancel} className="press min-h-16 rounded-full bg-fg/10 text-fg text-2xl font-bold">{lang === 'hi' ? 'नहीं, रद्द करें' : 'No, cancel'}</button>
        </div>
      </div>
    </div>
  )
}
