import { createContext, useContext, type ReactNode } from 'react'
import { paths } from './icons'
import { store, type State, type Action } from './store'

export const Frame = createContext<State>(store.read())
export const useFrame = () => useContext(Frame)
export function Icon({ name }: { name: string }) {
  const d = paths[name]
  if (!d) return null
  return (
    <svg
      className="ico"
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  )
}
export function DotLabel({ wide }: { wide: boolean }) {
  return (
    <svg className="spacing" aria-hidden="true" viewBox="0 0 54 26" fill="currentColor">
      {(wide ? [6, 27, 48] : [14, 27, 40]).map((x) => (
        <circle key={x} cx={x} cy={13} r={4.5} />
      ))}
    </svg>
  )
}
type ButtonProps = {
  a: Action
  children: ReactNode
  primary?: boolean
  danger?: boolean
  pressed?: boolean
}
export function Button({ a, children, primary, danger, pressed }: ButtonProps) {
  const frame = useFrame()
  const layout = a === 'pref0' || a === 'pref1' || a === 'once0' || a === 'once1'
  return (
    <button
      type="button"
      data-a={a}
      aria-pressed={pressed}
      className={primary ? 'primary' : danger ? 'danger' : ''}
      onClick={() => store.dispatch(a, frame)}
    >
      {layout ? <DotLabel wide={a.endsWith('1')} /> : <Icon name={a} />}
      {pressed && <Icon name="check" />}
      {children}
    </button>
  )
}
export const Pause = () => <Button a="pause">Pause</Button>
export const Finish = () => <Button a="finish">Finish</Button>
export const Clear = () => (
  <Button a="clear" danger>
    Clear session
  </Button>
)
export const Row = ({ children }: { children: ReactNode }) => <div className="row">{children}</div>
export const Title = ({ children }: { children: ReactNode }) => <h1 tabIndex={-1}>{children}</h1>
