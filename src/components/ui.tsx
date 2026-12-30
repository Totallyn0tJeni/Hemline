import { Component, createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'

/** Private windows can block the browser's database. Say so instead of showing a blank page. */
export class StorageGuard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="page"><h1>Hemline could not open</h1>
        <p className="empty">It keeps your closet in this browser’s storage, which may be blocked or full. Try a normal window instead of a private one, then reload.</p></div>
    )
  }
}

const ToastContext = createContext<(message: string) => void>(() => {})
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('')
  const timer = useRef<number>(undefined)
  const show = useCallback((m: string) => {
    setMessage(m)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMessage(''), 3500)
  }, [])
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toast" role="status" data-open={!!message}>{message}</div>
    </ToastContext.Provider>
  )
}

/** A row of choices. One choice behaves like radio buttons, many like checkboxes. */
export function Choices<T extends string>({ label, options, value, onChange, many }: {
  label: string; options: readonly T[]; value: T[]; onChange: (v: T[]) => void; many?: boolean
}) {
  return (
    <fieldset className="choices">
      <legend>{label}</legend>
      <div>
        {options.map((o) => (
          <button key={o} type="button" aria-pressed={value.includes(o)}
            onClick={() => onChange(many ? (value.includes(o) ? value.filter((x) => x !== o) : [...value, o]) : [o])}>
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/** A delete button that asks once, in place. */
export function ConfirmButton({ children, confirm, onConfirm }: { children: ReactNode; confirm: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false)
  return (
    <button type="button" className="text danger" onBlur={() => setArmed(false)}
      onClick={() => (armed ? onConfirm() : setArmed(true))}>
      {armed ? confirm : children}
    </button>
  )
}
