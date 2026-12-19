// Soft drifting colour glows + faint dot grid behind every screen.
export default function Ambient() {
  return (
    <div className="ambient pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
      <div className="glow glow-a" />
      <div className="glow glow-b" />
      <div className="glow glow-c" />
      <div className="absolute inset-0 dot-grid" />
    </div>
  )
}
