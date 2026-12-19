import React from 'react'
import { Glyph } from '../shared/ui'

// Big, always-visible SOS: a full-width red slab with a pulsing ring. Huge tap target for Ma.
export default function SOSButton({ onPress, texts }) {
  return (
    <button
      onClick={onPress}
      className="sos-button press relative w-full min-h-[8.5rem] rounded-[2.5rem] bg-danger text-white flex items-center justify-center gap-5 overflow-hidden animate-sos shadow-[0_18px_50px_-12px_rgba(240,80,106,.7)] focus:outline-none focus:ring-8 focus:ring-danger/40"
      aria-label={texts.sos}
    >
      <span className="absolute -left-8 -top-10 w-40 h-40 rounded-full bg-white/10" />
      <span className="absolute -right-10 -bottom-12 w-44 h-44 rounded-full bg-black/15" />
      <span className="relative w-20 h-20 rounded-full bg-white text-danger flex items-center justify-center">
        <Glyph name="lifebuoy" size={48} />
      </span>
      <span className="relative font-display text-6xl font-extrabold tracking-wide">{texts.sos}</span>
    </button>
  )
}
