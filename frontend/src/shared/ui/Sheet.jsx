// Bottom sheet. <Sheet open onClose title="...">content</Sheet>
export default function Sheet({ open, onClose, title, children }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-[2px] animate-pop" style={{ animationDuration: '.2s' }} onClick={onClose}>
      <div
        className="w-full max-w-md max-h-[88vh] overflow-y-auto bg-white rounded-t-[2rem] p-6 pb-10 animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-1.5 rounded-full bg-line mx-auto mb-4" />
        <div className="flex items-start justify-between gap-3 mb-4">
          <h2 className="text-2xl font-extrabold leading-tight">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="press w-10 h-10 rounded-full bg-lilac-soft text-xl leading-none shrink-0">×</button>
        </div>
        {children}
      </div>
    </div>
  )
}
