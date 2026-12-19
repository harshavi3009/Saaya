import { NavLink } from 'react-router-dom'

// Floating dark pill. items: [{ to, label, Icon, badge? }]. The active tab becomes a white bubble.
export default function BottomNav({ items }) {
  return (
    <nav className="lg:hidden fixed bottom-4 inset-x-4 z-40 max-w-md mx-auto pb-[env(safe-area-inset-bottom)]">
      <div className="bg-surface-2 border border-white/10 rounded-full p-2 flex items-center justify-between shadow-2xl animate-fade-up" style={{ animationDelay: '250ms' }}>
        {items.map(({ to, label, Icon, badge }) => (
          <NavLink key={to} to={to} aria-label={label} className="relative flex-1 flex justify-center">
            {({ isActive }) => (
              <span
                className={`flex items-center justify-center rounded-full transition-all duration-300 ${
                  isActive ? 'w-14 h-14 bg-accent text-ink scale-105' : 'w-12 h-12 text-white/60'
                }`}
              >
                <Icon size={isActive ? 26 : 24} />
                {badge > 0 && (
                  <span className="absolute top-0 right-[22%] bg-rose text-ink rounded-full text-[11px] font-extrabold min-w-5 h-5 px-1 flex items-center justify-center animate-pop">
                    {badge}
                  </span>
                )}
              </span>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
