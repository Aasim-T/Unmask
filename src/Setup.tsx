import { store } from './store'
import { Button, DotLabel, Icon, Title, useFrame } from './ui'
import meadow from './garden/island.webp'
import { Logo } from './garden/Home'
import type { Access } from '../engine'

export function Header({ task, home }: { task: boolean; home: () => void }) {
  const state = useFrame()
  const { sample, quiet, access } = state.settings
  const active = !!state.view
  const dark = access.theme === 'dark'
  function theme() {
    if (active) store.dispatch('toggle', state)
    else store.configure({ access: { ...access, theme: dark ? 'light' : 'dark' } }, state)
  }
  return (
    <header>
      {active ? (
        <Logo />
      ) : (
        <button data-g="home" onClick={home}>
          Garden home
        </button>
      )}
      <span className="tag">{sample ? 'Sample session' : 'Classroom practice'}</span>
      {(!active || (task && access.input !== 'switch')) && (
        <div className="options">
          {!active && (
            <button id="quiet" onClick={() => store.configure({ quiet: !quiet }, state)}>
              <Icon name={quiet ? 'eye' : 'hide'} />
              {quiet ? 'Show picture' : 'Hide picture'}
            </button>
          )}
          <button id="theme" onClick={theme}>
            <Icon name={dark ? 'light' : 'dark'} />
            {dark ? 'Light mode' : 'Dark mode'}
          </button>
        </div>
      )}
    </header>
  )
}

export function Setup() {
  const st = useFrame()
  const { sample, access, ms } = st.settings
  const tile = (choice: Access['input'] | Access['layout'], label: string) => {
    const layout = choice === 'Usual' || choice === 'More space'
    const selected = choice === (layout ? access.layout : access.input)
    const change = () =>
      store.configure(
        { access: layout ? { ...access, layout: choice } : { ...access, input: choice } },
        st,
      )
    return (
      <button
        type="button"
        className="tile"
        data-val={choice}
        aria-pressed={selected}
        onClick={change}
      >
        {layout ? <DotLabel wide={choice === 'More space'} /> : <Icon name={choice} />}
        {label}
        <i>
          <Icon name="check" />
        </i>
      </button>
    )
  }
  return (
    <>
      <div className="intro">
        <div>
          <span className="eyebrow">Number practice</span>
          <Title>
            Let’s play <br />
            with <em>dots.</em>
          </Title>
          <p>Look at two groups and choose which one has more dots. Take your time.</p>
        </div>
        <img className="meadow" src={meadow} alt="" />
      </div>
      <section className="settings">
        <h2>Set up practice</h2>
        <div className="modeBar" role="group" aria-label="Session type">
          <button
            data-mode="sample"
            aria-pressed={sample}
            onClick={() => store.configure({ sample: true }, st)}
          >
            {sample && <Icon name="check" />}Sample
          </button>
          <button
            data-mode="classroom"
            aria-pressed={!sample}
            onClick={() => store.configure({ sample: false }, st)}
          >
            {!sample && <Icon name="check" />}Classroom
          </button>
        </div>
        <p className="modeHint">
          {sample
            ? 'Try a fixed set of eight questions.'
            : 'Practise eight questions in a varied order.'}{' '}
          You can stop at any time.
        </p>
        <fieldset>
          <legend>How will you choose?</legend>
          <div className="tiles">
            {tile('touch', 'Touch')}
            {tile('keyboard', 'Keyboard')}
            {tile('switch', 'Switch')}
          </div>
        </fieldset>
        {access.input === 'switch' && (
          <div id="pace">
            <label>
              Scan interval{' '}
              <select
                id="speed"
                value={ms}
                onChange={(e) => store.configure({ ms: Number(e.target.value) }, st)}
              >
                {[1500, 3000, 5000, 8000].map((n) => (
                  <option key={n} value={n}>
                    {n / 1000} seconds
                  </option>
                ))}
              </select>
            </label>
            <div className="sub">
              Press Space to start scanning in practice. Press again to choose.
            </div>
          </div>
        )}
        <fieldset>
          <legend>Starting space between dots</legend>
          <div className="tiles pair">
            {tile('Usual', 'Usual')}
            {tile('More space', 'More space')}
          </div>
        </fieldset>
        <div className="startActions">
          <Button a="free" primary>
            Start with free choice
          </Button>
          <Button a="compare">Try both layouts</Button>
          <div className="sub">
            Free choice keeps your spacing. Trying both changes it between questions. You can stop
            comparing at any time.
          </div>
        </div>
      </section>
    </>
  )
}
