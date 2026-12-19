// Bottom sheet / modal. <Sheet open onClose title="...">content</Sheet>
export default function Sheet({ open, onClose, title, children }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/40" onClick={onClose}>
      <div
        className="w-full max-h-[85vh] overflow-y-auto bg-sand-50 rounded-t-3xl p-5 pb-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="text-3xl leading-none px-2">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
