import { useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Check,
  Flower2,
  Keyboard,
  MoveHorizontal,
  Pencil,
  RotateCcw,
  Shapes,
  Undo2,
} from 'lucide-react'
import { compareText, hintFor, sentences, words, type Match } from '../../engine/typing'
import pip from './pip.webp'
import './typing.css'

type Props = { quiet: boolean; wide: boolean; scanning: boolean; paused: boolean }

export function Typing({ quiet, wide, scanning, paused }: Props) {
  const [index, setIndex] = useState(0)
  const [spaced, setSpaced] = useState(wide)
  const [tiles, setTiles] = useState(scanning)
  const [draft, setDraft] = useState('')
  const [picked, setPicked] = useState<number[]>([])
  const [result, setResult] = useState<Match | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const feedback = useRef<HTMLDivElement>(null)
  const bank = useRef<HTMLDivElement>(null)
  const prompt = sentences[index]!
  const tokens = words(prompt)
  const answer = tiles ? picked.map((i) => tokens[i]).join(' ') : draft
  const hasWords = words(answer).length > 0
  const hint = result?.changes[0]

  useLayoutEffect(() => {
    if (!paused && result) feedback.current?.focus()
  }, [result, paused])

  function check() {
    if (hasWords) setResult(compareText(prompt, answer))
  }
  function edit(clear = false) {
    if (clear) {
      if (tiles) setPicked([])
      else setDraft('')
    }
    setResult(null)
    if (tiles) {
      requestAnimationFrame(() => {
        bank.current?.querySelector<HTMLButtonElement>('button:enabled')?.focus()
      })
      return
    }
    // Keep focus within the tap event so a touch keyboard can open.
    const field = input.current
    if (!field) return
    field.focus()
    if (hint && !clear) {
      const token = Array.from(draft.matchAll(/[\p{L}\p{M}\p{N}]+/gu))[hint.at - 1]
      const start = token?.index ?? draft.length
      field.setSelectionRange(start, start + (hint.kind === 'add' ? 0 : (token?.[0].length ?? 0)))
    }
  }
  function next() {
    setDraft('')
    setPicked([])
    setResult(null)
    setIndex((index + 1) % sentences.length)
    requestAnimationFrame(() => heading.current?.focus())
  }
  return (
    <section className={'panel typePlay' + (spaced ? ' spaced' : '')} aria-labelledby="copyHeading">
      <div className="copyTop">
        <span>
          <Keyboard aria-hidden="true" />
          Typing practice
        </span>
        <span>
          Sentence {index + 1} of {sentences.length}
        </span>
      </div>
      <h1 tabIndex={-1} id="copyHeading" ref={heading} aria-describedby="copyPromptText">
        Copy the sentence
      </h1>
      <div className="copyPrompt">
        {!quiet && <img src={pip} alt="" />}
        <p id="copyPromptText" className="copyText">
          {prompt}
        </p>
      </div>
      <div className="copyOptions" role="group" aria-label="Writing options">
        <button
          data-g="keyboardMode"
          aria-pressed={!tiles}
          onClick={() => {
            setTiles(false)
            setResult(null)
          }}
        >
          <Keyboard />
          Type
        </button>
        <button
          data-g="tileMode"
          aria-pressed={tiles}
          onClick={() => {
            setTiles(true)
            setResult(null)
          }}
        >
          <Shapes />
          Word buttons
        </button>
        <button data-g="typeSpace" aria-pressed={spaced} onClick={() => setSpaced(!spaced)}>
          <MoveHorizontal />
          More space
        </button>
      </div>
      <div className="copyWork">
        {tiles ? (
          <>
            <strong id="tileLabel">Your sentence</strong>
            <div className="copyText copyAnswer" role="status" aria-labelledby="tileLabel">
              {answer || 'Choose the words in order.'}
            </div>
            <div ref={bank} className="copyBank" role="group" aria-label="Choose words in order">
              {tokens
                .map((word, i) => (
                  <button
                    key={i}
                    data-g={'word' + i}
                    data-first={!result && !picked.includes(i) ? 'yes' : undefined}
                    disabled={picked.includes(i)}
                    onClick={() => {
                      setPicked([...picked, i])
                      setResult(null)
                    }}
                  >
                    {word}
                  </button>
                ))
                .reverse()}
              <button
                data-g="undoWord"
                disabled={!picked.length}
                onClick={() => {
                  setPicked(picked.slice(0, -1))
                  setResult(null)
                }}
              >
                <Undo2 />
                Undo
              </button>
            </div>
          </>
        ) : (
          <>
            <label htmlFor="copyInput">Your sentence</label>
            <textarea
              id="copyInput"
              ref={input}
              className="copyText copyAnswer"
              aria-describedby="copyPromptText copyInstructions"
              value={draft}
              maxLength={220}
              rows={2}
              autoCorrect="off"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="done"
              placeholder="Type the sentence here"
              onChange={(e) => {
                setDraft(e.target.value)
                setResult(null)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && !e.shiftKey) {
                  e.preventDefault()
                  check()
                }
              }}
            />
          </>
        )}
        <p id="copyInstructions">
          Take your time. Capitals, punctuation and extra spaces don’t count.
        </p>
      </div>
      {result && (
        <div
          className="copyResult"
          tabIndex={-1}
          ref={feedback}
          role="group"
          aria-labelledby="copyScore"
          aria-describedby="copyDetail"
        >
          <strong id="copyScore">
            {!quiet && <Flower2 aria-hidden="true" />}
            {result.percent}% word match
          </strong>
          <div id="copyDetail">
            {result.matched} of {result.total} words matched in order.
            <b>{hint ? hintFor(hint) : 'Every word matches!'}</b>
          </div>
        </div>
      )}
      <div className="copyActions">
        {!result && (
          <button
            className="solid"
            data-g="checkCopy"
            data-first={tiles && picked.length === tokens.length ? 'yes' : undefined}
            disabled={!hasWords}
            onClick={check}
          >
            <Check />
            Check my words
          </button>
        )}
        {hint && (
          <button className="solid" data-g="revise" data-first="yes" onClick={() => edit()}>
            <Pencil />
            Edit my sentence
          </button>
        )}
        {result && (
          <button data-g="retryCopy" onClick={() => edit(true)}>
            <RotateCcw />
            Try again
          </button>
        )}
        <button
          data-g="nextCopy"
          className={result && !hint ? 'solid' : ''}
          data-first={result && !hint ? 'yes' : undefined}
          onClick={next}
        >
          {index === sentences.length - 1 ? 'Back to first sentence' : 'Next sentence'}
          <ArrowRight />
        </button>
      </div>
      <p className="copyNote">
        The score only shows how closely the words match. Nothing is saved.
      </p>
    </section>
  )
}
