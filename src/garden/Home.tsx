import { useState } from 'react'
import {
  BookOpen,
  Keyboard,
  Play,
  Settings2,
  CircleHelp,
  Eye,
  EyeOff,
  Leaf,
  Sun,
  ShieldCheck,
  Moon,
  Rotate3D,
  PenLine,
} from 'lucide-react'
import { World } from './World'
import flower from './bloom.webp'
import island from './island.webp'
import carrot from './pick.webp'
import basket from './basket.webp'
import mushroom from './compare.webp'
import type { Game } from '../../engine/harvest'
export function Logo() {
  return (
    <span className="wordmark">
      <svg aria-hidden="true" viewBox="-26 -27 52 54">
        {Array.from({ length: 8 }, (_, i) => (
          <ellipse
            key={i}
            rx="8.9"
            ry="12.2"
            cy="-13.2"
            transform={'rotate(' + i * 45 + ')'}
            fill="#ffac23"
          />
        ))}
        <circle r="17" fill="#ffcb38" />
        <g fill="#19372d">
          <ellipse cx="-6" cy="-3" rx="2" ry="3.3" />
          <ellipse cx="6" cy="-3" rx="2" ry="3.3" />
        </g>
        <path
          d="M-6 4 Q0 12 6 4"
          fill="none"
          stroke="#19372d"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
      Unmask
    </span>
  )
}
export function Hills() {
  return (
    <div className="land" aria-hidden="true">
      <div className="cloud sky1" />
      <div className="cloud sky2" />
      <div className="cloud sky3" />
      <div className="cloud sky4" />
      <svg viewBox="0 0 1440 230" preserveAspectRatio="none">
        <path fill="#d5f2d3" d="M0 38Q143 80 285 136T750 104T1440 24V230H0Z" />
        <path fill="#bee7b9" d="M0 118Q326 41 602 176T1090 116T1440 44V230H0Z" />
        <path fill="#9ad7a8" d="M0 63Q130 77 347 181L947 230Q1327 90 1440 84V230H0Z" />
        <path fill="#7bc698" d="M0 114Q189 151 336 225H0ZM1440 121Q1325 135 1187 230H1440Z" />
        <path fill="var(--base)" d="M0 155C262 222 404 141 745 171S1132 218 1440 158V231H0Z" />
      </svg>
    </div>
  )
}
const cards = [
  ['count', 'Count carrots', 'Pick the right amount', carrot],
  ['share', 'Share fairly', 'Fill two baskets equally', basket],
  ['compare', 'Compare groups', 'Find which has more', mushroom],
  ['bloom', 'Bee garden', 'Make a flower tune', flower],
] as const
export function Home({
  start,
  night,
  toggleDay,
  open,
  quiet,
  plain,
  still,
  offline,
}: {
  night: boolean
  toggleDay: () => void
  start: (game: Game) => void
  open: (
    page: 'teacher' | 'options' | 'help' | 'compare' | 'bloom' | 'island' | 'reader' | 'typing',
  ) => void
  quiet: () => void
  plain: boolean
  still: boolean
  offline: string
}) {
  const [hi, greet] = useState(0)
  return (
    <>
      <div className="skybox">
        {!plain && (
          <>
            <Hills />
            {night && (
              <div aria-hidden="true" className="skyStars">
                {Array.from({ length: 36 }, (_, i) => (
                  <i
                    key={i}
                    style={{
                      left: ((i * 37.78) % 100) + '%',
                      top: ((i * 59.4) % 97) + '%',
                      width: (i % 3) + 3 + 'px',
                    }}
                  />
                ))}
              </div>
            )}
          </>
        )}
        <nav className="topline" aria-label="Garden tools">
          <Logo />
          <div className="navtools">
            <button
              data-g="daylight"
              aria-label={night ? 'Day garden' : 'Night garden'}
              title={night ? 'Day garden' : 'Night garden'}
              onClick={toggleDay}
            >
              {night ? <Sun /> : <Moon />}
            </button>
            <button aria-label="For teachers" data-g="teacher" onClick={() => open('teacher')}>
              <BookOpen /> <span>For teachers</span>
            </button>
            <button
              aria-label={plain ? 'Show garden' : 'Quiet mode'}
              data-g="plain"
              aria-pressed={plain}
              onClick={quiet}
            >
              {plain ? <Eye /> : <EyeOff />} <span>{plain ? 'Show garden' : 'Quiet mode'}</span>
            </button>
            <button
              aria-label="Settings"
              title="Settings"
              data-g="options"
              onClick={() => open('options')}
            >
              <Settings2 />
            </button>
          </div>
        </nav>
        <div className="hero">
          <div className="herotext">
            <div className="kicker">
              {night ? <Moon /> : <Sun />}
              Number play
            </div>
            <h1 tabIndex={-1}>
              Pip’s{' '}
              <span>
                Garden
                <svg aria-hidden="true" viewBox="0 0 250 24" preserveAspectRatio="none">
                  <path
                    d="M6 20Q119 -9 244 14"
                    stroke="#ffad35"
                    strokeWidth="8"
                    fill="none"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>
            <p>Help Pip pick carrots, share a harvest and explore numbers at your own pace.</p>
            <div className="herorow">
              <button className="start" data-g="start" onClick={() => start('count')}>
                <Play fill="currentColor" />
                Start playing
              </button>
              <button className="how" data-g="help" onClick={() => open('help')}>
                <CircleHelp />
                How to play
              </button>
            </div>
            <div className="writingTools">
              <button className="inkEntry" data-g="reader" onClick={() => open('reader')}>
                <PenLine />
                Handwriting reader
              </button>
              <button className="inkEntry" data-g="typing" onClick={() => open('typing')}>
                <Keyboard />
                Typing practice
              </button>
            </div>
          </div>
          {!plain && (
            <div className="isle">
              <div className="gardenShadow" />
              <div className="media" onPointerLeave={() => greet(0)}>
                <img
                  className="scene"
                  src={island}
                  alt="Pip the rabbit holding a carrot under an apple tree on a floating garden island."
                />
                <i aria-hidden="true" className="bee1" data-prop="1" data-tilt=".18" />
                <i aria-hidden="true" className="bee2" data-prop="2" data-tilt="-.28" />
                <svg viewBox="0 0 120 60" aria-hidden="true" className="trail">
                  <path
                    d="M4 46 C50 69 88 27 55 21S48 74 117 4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeDasharray="5 6"
                    strokeLinecap="round"
                  />
                </svg>
                <World kind="bee" version="home" still={still} />
                <button
                  className="buzzLink"
                  aria-label="Visit the bee garden"
                  title="Visit the bee garden"
                  onClick={() => open('bloom')}
                />
                <button className="see3d" data-g="island" onClick={() => open('island')}>
                  <Rotate3D />
                  Explore in 3D
                </button>
                <button
                  className="greet"
                  aria-label="Say hello to Pip"
                  onClick={() => greet((n) => (n + 1) % 4)}
                />
                <div role="status">
                  {hi > 0 && (
                    <span className="bubble">
                      {['', 'Hi! I’m Pip.', 'Let’s count together!', 'Take your time.'][hi]}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="library">
        <h2>
          <Leaf aria-hidden="true" />
          Choose an activity
          <Leaf aria-hidden="true" />
        </h2>
        <div className="choices">
          {cards.map(([type, title, detail, image]) => (
            <button
              className={'choice ' + type}
              data-g={type}
              key={type}
              onClick={() => (type === 'compare' || type === 'bloom' ? open(type) : start(type))}
            >
              {!plain && <img src={image} alt="" />}
              <span>
                <b>{title}</b>
                <small>{detail}</small>
              </span>
            </button>
          ))}
        </div>
        {plain && (
          <div className="rack">
            <button onClick={() => open('island')}>Find the chicks</button>
          </div>
        )}
        <div className="privacy">
          <ShieldCheck /> Answers stay in this tab <span aria-hidden="true">·</span>{' '}
          <span>{offline}</span>
        </div>
      </div>
    </>
  )
}
