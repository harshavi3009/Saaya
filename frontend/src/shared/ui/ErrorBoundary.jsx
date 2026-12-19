import { Component } from 'react'

// Catches a crash inside a screen so the phone shows a message instead of a blank page.
export default class ErrorBoundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error) { console.error('Screen crashed:', error) }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex flex-col items-center text-center gap-2 py-10 px-6" role="alert">
        <div className="text-5xl">😕</div>
        <div className="text-lg font-semibold">Something went wrong on this screen</div>
        <div className="text-sm text-sand-500">{String(this.state.error.message || this.state.error)}</div>
        <button onClick={() => location.reload()} className="mt-2 min-h-12 px-6 rounded-2xl bg-brand-600 text-white font-semibold">
          Reload
        </button>
      </div>
    )
  }
}
