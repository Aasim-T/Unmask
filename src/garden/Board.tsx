import { World } from './World'
import { details, type Turn } from '../../engine/harvest'
import { Check, Minus, Plus } from 'lucide-react'
export function Board({
  turn,
  choose,
  plain,
  one,
  still,
  wide,
  guide,
  token,
}: {
  token?: 'flower' | 'star' | 'dot' | undefined
  guide: boolean
  turn: Turn
  choose: (value: number) => void
  plain: boolean
  one: boolean
  still: boolean
  wide: boolean
}) {
  const info = details(turn),
    count = turn.game === 'count',
    cap = count ? Math.min(turn.goal + 2, 8) : turn.goal
  const ids = Array.from({ length: cap }, (_, i) => i)
  const left = ids.filter((i) => (count ? !turn.moves.includes(i) : i >= info.total))
  const prop = (n: number, inBox = false) => (
    <i
      key={n}
      className="thing"
      aria-hidden="true"
      data-prop={n}
      data-tilt={inBox ? -0.45 : ((n % 3) - 1) * 0.23}
    >
      {plain ? token === 'flower' ? '✿' : token === 'star' ? '★' : '●' : ''}
    </i>
  )
  function tray(list: number[]) {
    if (!guide) return list.map((n) => prop(n, true))
    const max = count ? turn.goal : turn.goal / 2
    return Array.from({ length: Math.max(max, list.length) }, (_, i) => (
      <span key={i} className={'guideSlot' + (i >= max ? ' extra' : '')} aria-hidden="true">
        {i < list.length ? prop(list[i]!, true) : i + 1}
      </span>
    ))
  }
  return (
    <div className={'board' + (wide ? ' roomy' : '') + (plain ? ' plain' : '')}>
      {count && !one ? (
        <div
          className="patch"
          style={{ maxWidth: cap <= 3 ? '480px' : cap === 4 ? '610px' : '690px' }}
        >
          {ids.map((n) => {
            const picked = turn.moves.includes(n)
            return (
              <button
                key={n}
                className="plot"
                data-g={'plot' + n}
                aria-label={(picked ? 'Return' : 'Pick') + ' ' + (token ?? 'carrot') + ' ' + (n + 1)}
                aria-pressed={picked}
                onClick={() => choose(n)}
              >
                {picked ? <Check size={32} /> : prop(n)}
              </button>
            )
          })}
        </div>
      ) : (
        <div className="supply" aria-hidden="true">
          {(one ? left.slice(0, 1) : left).map((n) => prop(n))}
          {!left.length ? <Check size={32} /> : null}
        </div>
      )}
      {count ? (
        <div className="collection">
          <div className="slotname">
            Picked <strong>{info.total}</strong>
          </div>
          <div className="picked">{one ? <span>Goal · {turn.goal}</span> : tray(turn.moves)}</div>
        </div>
      ) : (
        <div className="split">
          {['Red', 'Blue'].map((name, k) => (
            <button
              key={k}
              data-g={name}
              className={'bin bin' + k}
              aria-label={
                name +
                ' basket, ' +
                (k ? info.b : info.a) +
                (info.total === cap ? ', all shared' : ', give one')
              }
              aria-disabled={info.total === cap}
              onClick={() => {
                if (info.total < cap) choose(k)
              }}
            >
              <span className="slotname">
                {name} <strong>{k ? info.b : info.a}</strong>
              </span>
              {!one && (
                <span className="picked">{tray(ids.filter((i) => turn.moves[i] === k))}</span>
              )}
              <span className="give">{info.total === cap ? 'All shared' : '+ Give one'}</span>
            </button>
          ))}
        </div>
      )}
      {count && one ? (
        <div className="rack">
          <button
            data-g="take"
            onClick={() => {
              if (left.length) choose(left[0]!)
            }}
            disabled={!left.length}
          >
            <Plus /> Pick one
          </button>
          <button
            data-g="return"
            onClick={() => {
              if (turn.moves.length) choose(turn.moves.at(-1)!)
            }}
            disabled={!turn.moves.length}
          >
            <Minus /> Put back
          </button>
        </div>
      ) : null}
      {!plain && (
        <World
          kind="carrot"
          version={[turn.moves.join(':'), turn.goal, one, wide, guide].join('/')}
          still={still}
        />
      )}
    </div>
  )
}
