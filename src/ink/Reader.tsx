import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import {
  ArrowLeft,
  Check,
  Camera,
  Copy,
  PenLine,
  RotateCw,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Trash2,
  Undo2,
  Volume2,
  X,
  Plus,
  Crop,
} from 'lucide-react'
import { recognize, type Style, type Example, type Result } from './recognize'
import { example } from './example'
import pip from '../garden/pip.webp'
import './reader.css'
type Step = 'start' | 'draw' | 'photo' | 'review' | 'show' | 'edit'
type Stroke = number[][]
type CropBox = { left: number; right: number; top: number; bottom: number }
const full: CropBox = { left: 0, right: 100, top: 0, bottom: 100 }
const styles = ['letters', 'capitals', 'small', 'numbers'] as const
const titles = { letters: 'Mixed letters', capitals: 'ABC', small: 'abc', numbers: '123' }
const labels = {
  letters: 'Mixed letters',
  capitals: 'ABC, capital letters',
  small: 'abc, lowercase letters',
  numbers: '123, numbers',
}
function paint(c: HTMLCanvasElement, marks: Stroke[]) {
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.lineWidth = 10
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.strokeStyle = '#233b63'
  for (const path of marks) {
    ctx.beginPath()
    for (const pt of path) ctx.lineTo(pt[0]!, pt[1]!)
    if (path.length === 1) {
      const p = path[0]!
      ctx.lineTo(p[0]! + 0.1, p[1]! + 0.1)
    }
    ctx.stroke()
  }
}
function readPixels(canvas: HTMLCanvasElement, box: CropBox) {
  const w = canvas.width,
    h = canvas.height
  return canvas
    .getContext('2d')!
    .getImageData(
      Math.floor((w * box.left) / 100),
      Math.floor((h * box.top) / 100),
      Math.max(1, Math.floor((w * (box.right - box.left)) / 100)),
      Math.max(1, Math.floor((h * (box.bottom - box.top)) / 100)),
    )
}
function ExampleNote() {
  const demo = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    paint(demo.current!, example)
  }, [])
  return <canvas aria-hidden="true" className="demoInk" ref={demo} width={1040} height={300} />
}
async function photoCanvas(file: File) {
  if (
    !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
    file.size > 16 * 1024 * 1024
  )
    throw Error('Choose a JPG, PNG or WebP photo under 16 MB.')
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    if (
      !image.naturalWidth ||
      !image.naturalHeight ||
      image.naturalWidth * image.naturalHeight > 52000000
    )
      throw Error()
    const ratio = Math.min(
      1,
      1700 / image.naturalWidth,
      1700 / image.naturalHeight,
      Math.sqrt(2000000 / (image.naturalWidth * image.naturalHeight)),
    )
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio))
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas
  } catch {
    throw Error('That picture could not be opened. Try a smaller JPG or PNG.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
export function Reader({
  home,
  quiet,
  paused,
}: {
  home: () => void
  quiet: boolean
  paused: boolean
}) {
  const [step, setStep] = useState<Step>('start')
  const [kind, source] = useState<'draw' | 'photo'>('draw')
  const [style, changeStyle] = useState<Style>('letters')
  const padHeight = useRef(300)
  const [fix, focusLetter] = useState(-1)
  const [marks, draw] = useState<Stroke[]>([])
  const [photo, setPhoto] = useState<HTMLCanvasElement>()
  const [box, crop] = useState(full)
  const [adjust, toggle] = useState(false)
  const [result, read] = useState<Result>()
  const [draft, type] = useState('')
  const [final, show] = useState('')
  const [remember, setRemember] = useState(false)
  const [samples, save] = useState<Example[]>([])
  const [notice, say] = useState('')
  const [busy, working] = useState(false)
  const [talking, talk] = useState(false)
  const [exampleMode, demo] = useState(false)
  const pen = useRef<{ id: number; points: Stroke } | null>(null)
  const layer = useRef<HTMLCanvasElement>(null),
    file = useRef<HTMLInputElement>(null),
    heading = useRef<HTMLHeadingElement>(null)
  const last = useRef(0),
    speech = useRef<SpeechSynthesisUtterance | null>(null)
  const prevStep = useRef<Step>('start')
  const writing = step === 'draw' || step === 'photo'
  const preview = writing || step === 'review'
  const start = (to: Step) => {
    say('')
    setStep(to)
    stop()
  }
  function stop() {
    if (speech.current && 'speechSynthesis' in window) {
      speech.current.onend = null
      speech.current.onerror = null
      window.speechSynthesis.cancel()
      speech.current = null
    }
    talk(false)
  }
  function speak() {
    if (talking) {
      stop()
      return
    }
    say('')
    try {
      const system = window.speechSynthesis
      const voice = system.getVoices().find((v) => v.localService && v.lang.startsWith('en'))
      if (!voice) throw Error()
      const utterance = new SpeechSynthesisUtterance(final)
      utterance.voice = voice
      utterance.lang = voice.lang
      utterance.rate = 0.87
      speech.current = utterance
      utterance.onend = () => {
        speech.current = null
        talk(false)
      }
      utterance.onerror = () => {
        talk(false)
        say('The voice could not play. Your words are still on screen.')
      }
      talk(true)
      system.speak(utterance)
    } catch {
      talk(false)
      say('No offline English voice is available here. You can show or copy the words.')
    }
  }
  useEffect(() => {
    if (paused) {
      stop()
      pen.current = null
    }
  }, [paused])
  useEffect(() => {
    return () => {
      last.current++
      if (speech.current) window.speechSynthesis.cancel()
    }
  }, [])
  useLayoutEffect(() => {
    if (!paused && prevStep.current !== step) {
      heading.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
      prevStep.current = step
    }
    if (step === 'show' && 'speechSynthesis' in window) window.speechSynthesis.getVoices()
  }, [step, paused])
  useLayoutEffect(() => {
    const c = layer.current
    if (!c || !preview) return
    if (kind === 'draw') {
      c.width = 1040
      c.height = padHeight.current
      paint(c, marks)
    } else if (photo) {
      const ctx = c.getContext('2d')!
      if (step === 'review') {
        const data = readPixels(photo, box)
        c.width = data.width
        c.height = data.height
        ctx.putImageData(data, 0, 0)
      } else {
        c.width = photo.width
        c.height = photo.height
        ctx.drawImage(photo, 0, 0)
      }
    }
  }, [marks, photo, preview, step, kind, box, paused])
  function resetInput() {
    last.current++
    pen.current = null
    focusLetter(-1)
    working(false)
    setPhoto(undefined)
    draw([])
    type('')
    read(undefined)
    setRemember(false)
    demo(false)
    crop(full)
    toggle(false)
    say('')
  }
  function blank(withDemo = false) {
    resetInput()
    padHeight.current = withDemo
      ? 300
      : Math.max(300, Math.min(570, Math.round(180000 / window.innerWidth)))
    source('draw')
    demo(withDemo)
    draw(withDemo ? example : [])
    if (withDemo) changeStyle('capitals')
    start('draw')
  }
  async function loadPhoto(f: File) {
    resetInput()
    const id = last.current
    working(true)
    try {
      const value = await photoCanvas(f)
      if (id !== last.current) return
      setPhoto(value)
      source('photo')
      start('photo')
    } catch (e) {
      if (id === last.current) say((e as Error).message)
    } finally {
      if (id === last.current) working(false)
    }
  }
  function rotate() {
    if (!photo) return
    const c = document.createElement('canvas')
    c.width = photo.height
    c.height = photo.width
    const ctx = c.getContext('2d')!
    ctx.translate(c.width, 0)
    ctx.rotate(Math.PI / 2)
    ctx.drawImage(photo, 0, 0)
    setPhoto(c)
    crop(full)
    say('')
  }
  function coords(e: PointerEvent<HTMLCanvasElement>) {
    const c = e.currentTarget,
      r = c.getBoundingClientRect()
    return [((e.clientX - r.left) * c.width) / r.width, ((e.clientY - r.top) * c.height) / r.height]
  }
  function begin(e: PointerEvent<HTMLCanvasElement>) {
    if (!writing || kind !== 'draw' || busy || pen.current || !e.isPrimary || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    say('')
    demo(false)
    pen.current = { id: e.pointerId, points: [coords(e)] }
    paint(e.currentTarget, [...marks, pen.current.points])
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const penDown = pen.current
    if (penDown?.id !== e.pointerId) return
    penDown.points.push(coords(e))
    paint(e.currentTarget, [...marks, penDown.points])
  }
  function end(e: PointerEvent<HTMLCanvasElement>) {
    if (pen.current?.id !== e.pointerId) return
    const points = pen.current.points
    pen.current = null
    draw((p) => [...p, points])
  }
  function analyze() {
    if (!layer.current || busy || pen.current) return
    const id = ++last.current
    working(true)
    say('Reading the ink on this device…')
    window.setTimeout(() => {
      if (last.current !== id || !layer.current) return
      try {
        const r = recognize(readPixels(layer.current, box), style, samples)
        focusLetter(-1)
        read(r)
        type(r.words.map((w) => w.value).join(' '))
        start('review')
      } catch (e) {
        say((e as Error).message || 'Please try another line.')
      } finally {
        working(false)
      }
    }, 50)
  }
  function confirm() {
    const value = draft.trim()
    if (!value) return
    if (step === 'review' && result && remember) {
      const entry = { sample: result.sample, mode: style, value }
      save((list) => [...list, entry].slice(-12))
    }
    show(step === 'edit' ? value : [final, value].filter(Boolean).join(' '))
    resetInput()
    start('show')
  }
  function changeWord(i: number, value: string) {
    const current = draft.trim().split(/\s+/)
    current[i] = value
    type(current.join(' '))
  }
  const headingText =
    step === 'show'
      ? 'My words'
      : step === 'review'
        ? 'Did I read it right?'
        : step === 'edit'
          ? 'Edit your message'
          : step === 'photo'
            ? 'Check your photo'
            : step === 'draw'
              ? 'Write one line'
              : 'Read my writing'
  const back = () => {
    resetInput()
    start('start')
  }
  const letterOptions = result?.words.flatMap((w) => w.alternatives) ?? []
  const glyphs = [...draft].map((c, i) => ({ c, i })).filter((p) => p.c.trim())
  const editableLetters =
    letterOptions.length > 0 &&
    glyphs.length === letterOptions.length &&
    /^[a-zA-Z0-9 ]+$/.test(draft)
  function replaceLetter(c: string) {
    const idx = glyphs[fix]?.i
    if (idx === undefined) return
    type(draft.slice(0, idx) + c + draft.slice(idx + 1))
    say('Position ' + (fix + 1) + ' now reads ' + c + '.')
  }
  const allowSave = step === 'review' && !!result
  return (
    <section className="panel inkPane" aria-labelledby="inkTitle">
      {step !== 'show' && (
        <div className="kicker">
          <PenLine aria-hidden="true" />
          Handwriting reader
        </div>
      )}
      <h1 id="inkTitle" ref={heading} tabIndex={-1}>
        {headingText}
      </h1>
      {step === 'start' && (
        <>
          <p>Turn a short handwritten line into a message you can check and show.</p>
          <div className="inkWays">
            <button
              className="snapChoice"
              data-g="picture"
              disabled={busy}
              data-first="yes"
              onClick={() => file.current?.click()}
            >
              <Camera />
              <b>Choose a photo</b>
              <span>From paper</span>
            </button>
            <button className="penChoice" data-g="pen" disabled={busy} onClick={() => blank()}>
              <PenLine />
              <b>Write here</b>
              <span>Finger, pen or mouse</span>
            </button>
          </div>
          <input
            type="file"
            ref={file}
            aria-label="Choose a photo of one handwritten line"
            hidden
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void loadPhoto(f)
            }}
          />
          <p className="inkTip">
            Try English letters or numbers with a little space between them. Joined letters are
            harder to read.
          </p>
          <div className="inkNote">
            {!quiet && (
              <>
                <img src={pip} alt="" />
                <ExampleNote />
              </>
            )}
            <button data-g="tryInk" disabled={busy} onClick={() => blank(true)}>
              <Sparkles />
              Try an example
            </button>
          </div>
          <div className="rack">
            {final && <button onClick={() => start('show')}>Return to my message</button>}
          </div>
        </>
      )}
      {writing && (
        <p>
          {step === 'photo'
            ? 'Keep one short line in view. Use Crop to leave out the rest of the page.'
            : exampleMode
              ? 'This sample goes through the same reader as your own writing.'
              : 'Write up to 32 letters or digits. Leave a gap between letters and a bigger gap between words.'}
        </p>
      )}
      {step === 'review' && (
        <p>Compare my suggestion with your writing. Change anything you want before you confirm.</p>
      )}
      {preview && (
        <div className={'inkSurface ' + (step === 'draw' ? 'withPen' : '')}>
          <div className="inkPaper">
            <canvas
              ref={layer}
              role="img"
              aria-label={
                step === 'draw'
                  ? 'Drawing area for one line. Write with your finger, a mouse or a pen.'
                  : 'Original handwriting for comparison'
              }
              onPointerDown={begin}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={end}
              onLostPointerCapture={end}
            />
            {step === 'draw' && !marks.length && (
              <span className="inkHint" aria-hidden="true">
                Write here
              </span>
            )}
            {step === 'photo' && box !== full && (
              <span
                className="inkCrop"
                style={{
                  left: box.left + '%',
                  top: box.top + '%',
                  width: box.right - box.left + '%',
                  height: box.bottom - box.top + '%',
                }}
              />
            )}
          </div>
        </div>
      )}
      {writing && (
        <>
          <div className="rack inkTools">
            {kind === 'draw' ? (
              <>
                <button
                  disabled={!marks.length || busy}
                  onClick={() => {
                    draw((v) => v.slice(0, -1))
                    demo(false)
                    say('')
                  }}
                >
                  <Undo2 />
                  Undo stroke
                </button>
                <button disabled={!marks.length || busy} onClick={() => blank()}>
                  <Trash2 />
                  Clear pad
                </button>
              </>
            ) : (
              <>
                <button onClick={() => toggle((v) => !v)} disabled={busy} aria-expanded={adjust}>
                  <Crop />
                  Crop
                </button>
                <button onClick={rotate} disabled={busy}>
                  <RotateCw />
                  Rotate
                </button>
              </>
            )}
          </div>
          {kind === 'photo' && adjust && (
            <div className="cropTools">
              {(['top', 'bottom', 'left', 'right'] as const).map((edge) => {
                const lower = edge === 'top' || edge === 'left'
                const min = lower ? 0 : (edge === 'right' ? box.left : box.top) + 4
                const max = !lower ? 100 : (edge === 'left' ? box.right : box.bottom) - 4
                return (
                  <label key={edge}>
                    <span>{edge}</span>
                    <input
                      type="range"
                      disabled={busy}
                      min={min}
                      max={max}
                      value={box[edge]}
                      onChange={(e) => {
                        crop({ ...box, [edge]: Number(e.target.value) })
                        say('')
                      }}
                    />
                    <span>{box[edge]}%</span>
                  </label>
                )
              })}
              <button disabled={busy} onClick={() => crop(full)}>
                Reset crop
              </button>
            </div>
          )}
          <div className="rack inkStyles" role="group" aria-label="What did you write?">
            {styles.map((s) => (
              <button
                key={s}
                disabled={busy}
                onClick={() => {
                  changeStyle(s)
                  say('')
                }}
                aria-label={labels[s]}
                aria-pressed={style === s}
              >
                {titles[s]}
              </button>
            ))}
          </div>
          <div className="rack">
            <button onClick={back} disabled={busy}>
              <ArrowLeft />
              Back
            </button>
            <button
              className="start"
              data-first="yes"
              data-g="readInk"
              disabled={busy || (step === 'draw' && !marks.length)}
              onClick={analyze}
            >
              <ScanLine />
              {busy ? 'Reading…' : 'Read my writing'}
            </button>
          </div>
        </>
      )}
      {(step === 'review' || step === 'edit') && (
        <>
          {result?.joined && (
            <p className="inkTip">
              Some letters touch. I can’t separate them reliably. You can enter your reading below.
            </p>
          )}
          {result && result.personal.length > 0 && (
            <div className="rack inkPersonal">
              Similar to your example
              {result.personal.map((t) => (
                <button key={t} onClick={() => type(t)}>
                  {t}
                </button>
              ))}
            </div>
          )}
          {result?.words.some((w) => w.uncertain) && (
            <p className="inkTip">Please double-check the words marked “Check”.</p>
          )}
          {result?.words.map((word, i) =>
            word.options.length > 1 || word.uncertain ? (
              <div
                key={i}
                className="rack inkAlternates"
                role="group"
                aria-label={'Word ' + (i + 1) + ' options'}
              >
                <span>
                  {word.uncertain ? 'Check word' : 'Word'} {i + 1}
                </span>
                {word.options.map((v) => (
                  <button
                    key={v}
                    onClick={() => changeWord(i, v)}
                    aria-pressed={draft.trim().split(/\s+/)[i] === v}
                  >
                    {v}
                  </button>
                ))}
              </div>
            ) : null,
          )}
          <label className="inkEdit">
            Your words
            <textarea
              rows={2}
              spellCheck={false}
              autoCorrect="off"
              autoComplete="off"
              autoCapitalize="off"
              maxLength={step === 'edit' ? Math.max(500, final.length) : 160}
              value={draft}
              onChange={(e) => type(e.target.value)}
              placeholder="Correct your words here"
            />
          </label>
          {editableLetters && (
            <div className="inkFix">
              <button
                aria-expanded={fix !== -1}
                onClick={() => focusLetter(fix === -1 ? 0 : -1)}
                data-g="letterFix"
              >
                <PenLine />
                {fix === -1 ? 'Change one character' : 'Finish corrections'}
              </button>
              {fix !== -1 && (
                <>
                  <p className="inkTip">Select a character, then choose a replacement.</p>
                  <div className="rack" role="group" aria-label="Character to change">
                    {glyphs.map(({ c }, i) => (
                      <button
                        key={i}
                        onClick={() => focusLetter(i)}
                        aria-label={c + ', position ' + (i + 1)}
                        aria-pressed={i === fix}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                  <div className="rack" role="group" aria-label="Replacements">
                    <b>Replace {glyphs[fix]?.c} with</b>
                    {letterOptions[fix]?.map((c) => (
                      <button
                        key={c}
                        onClick={() => replaceLetter(c)}
                        aria-pressed={c === glyphs[fix]?.c}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
          {allowSave && (
            <>
              <button
                className="inkRemember"
                data-g="rememberInk"
                aria-pressed={remember}
                onClick={() => setRemember((v) => !v)}
              >
                {remember ? <Check /> : <Plus />}Remember this example until I leave
              </button>
              {remember && (
                <p className="inkTip">
                  After you confirm, a pattern of the ink and your words stay in this reader. A
                  similar shape can suggest the same words again.
                </p>
              )}
            </>
          )}
          <div className="rack">
            <button
              onClick={() => {
                setRemember(false)
                if (step === 'review') start(kind)
                else {
                  start('show')
                }
              }}
            >
              <ArrowLeft />
              Back
            </button>
            <button
              className="solid"
              data-g="confirmInk"
              disabled={!draft.trim()}
              onClick={confirm}
            >
              <Check />
              Confirm my words
            </button>
          </div>
        </>
      )}
      {step === 'show' && (
        <>
          <div className="inkOutput" dir="auto">
            {final}
          </div>
          <div className="rack">
            <button className="start" data-g="speakInk" onClick={speak}>
              <Volume2 />
              {talking ? 'Stop reading' : 'Read aloud'}
            </button>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(final)
                  say('Copied. The message stays on your clipboard until you replace it.')
                } catch {
                  say('Select your words and use Copy on your device.')
                }
              }}
            >
              <Copy />
              Copy text
            </button>
          </div>
          <div className="rack">
            <button data-g="moreInk" onClick={back}>
              <Plus />
              Add a line
            </button>
            <button
              onClick={() => {
                type(final)
                start('edit')
              }}
            >
              <PenLine />
              Edit
            </button>
            <button
              onClick={() => {
                show('')
                back()
              }}
            >
              <Trash2 />
              Clear message
            </button>
          </div>
          <p className="inkTip">Only a voice on your device can read this aloud.</p>
        </>
      )}
      <div role="status" className="inkNotice">
        {notice}
      </div>
      {!!samples.length && (
        <div className="rack inkForget">
          <button
            data-g="forgetInk"
            onClick={() => {
              save([])
              if (result) read({ ...result, personal: [] })
              say('Examples cleared.')
            }}
          >
            <Trash2 />
            Forget examples ({samples.length})
          </button>
        </div>
      )}
      <div className="inkFine">
        <ShieldCheck aria-hidden="true" />
        <span>Processed on this device. Leaving the reader clears your writing and examples.</span>
      </div>
      {step === 'show' && (
        <div className="rack">
          <button onClick={home}>
            <X />
            Clear and go home
          </button>
        </div>
      )}
    </section>
  )
}
