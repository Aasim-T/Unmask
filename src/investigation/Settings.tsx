import { useRef, useState } from 'react'
import { Check, Download, Upload } from 'lucide-react'
import {
  defaultPreferences,
  describe,
  keys,
  options,
  parsePreferences,
  serializePreferences,
  sizeLimit,
  type Preferences,
} from '../../engine/preferences'
import { tone } from '../garden/support'

const labels = {
  representation: ['View', 'Garden', 'Simple dots'],
  spacing: ['Spacing', 'Usual spacing', 'More space'],
  motion: ['Motion', 'Full motion', 'Reduced motion'],
  input: ['Presentation', 'Together', 'One at a time'],
  audio: ['Sound', 'Sound off', 'Sound on'],
  theme: ['Theme', 'Light', 'Dark'],
  scan: ['Space scanning', 'Off', '1.2 seconds', '2 seconds', '3.2 seconds'],
}
export function exportSettings(settings: Preferences) {
  const data = new Blob([serializePreferences(settings)], { type: 'application/json' })
  const url = URL.createObjectURL(data)
  const a = document.createElement('a')
  a.href = url
  a.download = 'unmask-preferences.json'
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function Settings({
  initial,
  choice,
  active,
  save,
  cancel,
  defer,
}: {
  initial: Preferences
  choice: boolean
  active: boolean
  save: (p: Preferences, rest?: boolean) => void
  cancel: () => void
  defer: () => void
}) {
  const [p, change] = useState(initial)
  const [message, say] = useState('')
  const upload = useRef<HTMLInputElement>(null)
  async function load(file: File) {
    try {
      if (file.size > sizeLimit) throw Error()
      change(parsePreferences(await file.text()))
      say('Settings loaded. Check them below before applying.')
    } catch {
      say('Cannot load this file. Choose a version 1 Unmask settings file, up to 1 KB.')
    }
  }
  return (
    <section className="lab-sheet">
      <p className="lab-eyebrow">{choice ? 'Your choice' : 'Accessibility'}</p>
      <h1>{choice ? 'What would you like next time?' : 'Your settings'}</h1>
      <p>
        {choice
          ? 'Pick the way you like to play. It is fine to choose later.'
          : active
            ? 'Your answer stays here. Apply to this question or keep your choices for the rest of the activity. Changing spacing for the rest replaces the planned gaps.'
            : 'Choose how to play in Investigations. You can pause or change these during a question.'}
      </p>
      {!active && !choice && (
        <div className="lab-tools">
          <input
            hidden
            type="file"
            accept=".json,application/json"
            aria-label="Choose preferences"
            ref={upload}
            onChange={(e) => {
              const file = e.currentTarget.files?.[0]
              e.currentTarget.value = ''
              if (file) void load(file)
            }}
          />
          <button onClick={() => upload.current?.click()}>
            <Upload />
            Import settings
          </button>
          <button onClick={() => exportSettings(p)}>
            <Download />
            Export settings
          </button>
          <button
            onClick={() => {
              change(defaultPreferences)
              say('Defaults selected.')
            }}
          >
            Reset settings
          </button>
        </div>
      )}
      <div role="status">{message}</div>
      <div className="lab-settings">
        {keys.map((k) => (
          <div key={k} role="group" aria-label={labels[k][0]}>
            <strong>{labels[k][0]}</strong>
            <div className="lab-tools">
              {options[k].map((value, i) => (
                <button
                  key={String(value)}
                  aria-pressed={p[k] === value}
                  onClick={() => {
                    change({ ...p, [k]: value })
                    say('')
                    if (k === 'audio' && value) tone(4)
                  }}
                >
                  {p[k] === value && <Check />}
                  {labels[k][i + 1]}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p>With scanning on, press Space to start, then Space to choose the highlighted button.</p>
      <p className="lab-note">
        Only selected settings go into the file. Answers and writing stay out. {describe(p)}.
      </p>
      <div className="lab-tools">
        <button className="solid" data-first="yes" onClick={() => save(p)}>
          {choice ? 'Choose these settings' : 'Apply settings'}
        </button>
        {active && <button onClick={() => save(p, true)}>Keep for the rest of the activity</button>}
        {choice && <button onClick={defer}>Decide later</button>}
        <button onClick={cancel}>Back</button>
      </div>
    </section>
  )
}
