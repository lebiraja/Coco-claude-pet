import type { Helper, Place } from '../types'
import { helperColors } from './art'
import { SMALL_WIDTH, pathAt, smallX } from './space'

// How a small Coco looks and moves: 8 points wide and 4 tall, so many fit. See docs/decisions/0011.
// The letters are those of sprites.ts, and: C and c a cloud of dust, Y a star or halo, H a hat.

const HEIGHT = 4
const stand = ['.BBBBBB.', '.BKBBKB.', 'ABBBBBBA', '.A.AA.A.']
const stride = ['.BBBBBB.', '.BKBBKB.', 'ABBBBBBA', 'A.A..A.A']
const armsUp = ['ABBBBBBA', 'ABKBBKBA', '.BBBBBB.', 'A.A..A.A']
const armsOut = ['.BBBBBB.', 'ABKBBKBA', '.BBBBBB.', '.A.AA.A.']

export const SMALL_ART = {
  stand: [stand],
  walk: [stand, stride],
  joy: [armsUp, armsOut],
  sleep: [['........', '.BBBBBB.', '.BABBAB.', 'ABBBBBBA']],
  fallen: [['.A.AA.A.', 'ABBBBBBA', '.BKBBKB.', '.BBBBBB.']],
  /** One point wider at both sides, so the two of a fight make one cloud. */
  cloud: [
    ['.C.CCcC.A.', 'CYCCBBCCCC', 'CCcCCCCBCc', '.CCCCcCCC.'],
    ['.A.CcCC.C.', 'cCCCCBBCCC', 'CCBCcCCBCC', '.CcCCCCcY.'],
    ['..YCCCcCC.', 'CCcCBBCCAC', 'CCCCCCcCCC', '.ACCcCCCc.'],
  ],
  ghost: [['..YYYY..', '.WWWWWW.', '.WKWWKW.', '.W.WW.W.'], ['..YYYY..', '.WWWWWW.', '.WKWWKW.', 'W.WW.WW.']],
  gone: [[]],
} as const satisfies Record<string, readonly (readonly string[])[]>
type Art = keyof typeof SMALL_ART

/** A small Coco on the stage. A new `beat` starts its own movement again, whatever the others do. */
export type Small = Pick<Helper, 'name' | 'coat' | 'act' | 'beat'> & { key: string; from: Place; to: Place; walkMs: number }

/** One of them at one moment. `up` is in points from the ground; `fade` counts the steps of a ghost's end. */
export type SmallPlaced = { x: number; up: number; art: Art; frame: number; isBlinking: boolean; fade: number }

const TOPPLE_AT = 700
const GHOST_AT = 1_200
const GHOST_MS = 1_200
const TILE = [0, 1, 0, -1] as const
/** How the wave travels: the far end jumps this much later. */
const STADIUM_DELAY_MS = 2_000

type Move = { art: Art; frame?: number; x?: number; up?: number; fade?: number }

/** A somersault, `share` of the way through. */
function flip(share: number): Move {
  if (share <= 0 || share >= 1) return { art: 'stand' }
  return { art: share > 0.3 && share < 0.7 ? 'fallen' : 'joy', up: Math.round(4 * Math.sin(Math.PI * share)) }
}

function farewell(act: 'done' | 'failed', ms: number): Move {
  if (ms < TOPPLE_AT) {
    return act === 'done'
      ? { art: 'joy', frame: Math.floor(ms / 200) % 2, up: Math.round(2 * Math.abs(Math.sin((Math.PI * ms) / 500))) }
      : { art: 'stand', x: TILE[Math.floor(ms / 80) % 4]! }
  }
  // It drops on its head and bounces once.
  if (ms < GHOST_AT) return { art: 'fallen', up: ms < TOPPLE_AT + 100 ? 2 : ms > TOPPLE_AT + 200 && ms < TOPPLE_AT + 350 ? 1 : 0 }
  const share = (ms - GHOST_AT) / GHOST_MS
  if (share >= 1) return { art: 'gone' }
  return {
    art: 'ghost', frame: Math.floor(ms / 250) % 2, x: Math.round(Math.sin(share * 3 * Math.PI)), up: Math.round(share * 6),
    fade: share < 0.5 ? 0 : share < 0.8 ? 1 : 2,
  }
}

function moveOf(act: Helper['act'], ms: number, share: number): Move {
  switch (act) {
    case 'rest': return { art: 'stand' }
    case 'asleep': return { art: 'sleep' }
    case 'dance': return { art: 'joy', frame: Math.floor(ms / 250) % 2, x: TILE[Math.floor(ms / 250) % 4]! }
    case 'flip': return flip(ms / 1_100)
    case 'stadium': return flip((ms - share * STADIUM_DELAY_MS) / 900)
    case 'fight': return { art: 'cloud', frame: Math.floor(ms / 150) % 3, x: TILE[Math.floor(ms / 100) % 4]! }
    case 'dizzy': return { art: 'fallen', x: TILE[Math.floor(ms / 200) % 4]! }
    case 'done': case 'failed': return farewell(act, ms)
  }
}

/** With less motion each act is one picture that holds still. */
const STILL: Record<Helper['act'], Art> = {
  rest: 'stand', asleep: 'sleep', dance: 'joy', flip: 'joy', stadium: 'joy', fight: 'cloud', dizzy: 'fallen', done: 'ghost', failed: 'fallen',
}

export function smallPlaced({ from, to, walkMs, act }: Small, { columns, rows }: { columns: number; rows: number }, ms: number, isStill: boolean): SmallPlaced {
  const isWalking = !isStill && ms < walkMs
  const at = isWalking ? pathAt(from, to, ms) : to
  const move: Move = isStill ? { art: STILL[act] }
    : isWalking ? { art: 'walk', frame: Math.floor(ms / 200) % 2 } : moveOf(act, ms, to.x)
  const x = smallX(columns, at.x) + (move.x ?? 0)
  const up = Math.round(at.lane * HEIGHT) + (move.up ?? 0)
  return {
    // The cloud is a point wider at both sides.
    x: move.art === 'cloud' ? Math.min(columns - SMALL_WIDTH - 1, Math.max(1, x)) : x,
    // Only a ghost leaves through the top.
    up: move.art === 'ghost' ? up : Math.min(up, rows * 2 - HEIGHT),
    art: move.art,
    frame: move.frame ?? 0,
    isBlinking: !isStill && move.art === 'stand' && ms % 4_000 >= 3_800,
    fade: move.fade ?? 0,
  }
}

/** A hat tells the agent's job: by the first word in its type that is known. */
const HATS: readonly (readonly [RegExp, string])[] = [
  [/explor|search|research/i, '#c8a165'],
  [/plan|architect|engineer/i, '#ffd21f'],
  [/test|debug|review|e2e/i, '#7dffb0'],
]
const hatOf = (name: string) => HATS.find(([word]) => word.test(name))?.[1]

const GHOSTS = { done: ['#f7f3ff', '#aaa4bb', '#5f5b6e'], failed: ['#a3a0ab', '#77747f', '#4a4850'] } as const

/** Calls `point` for each point of it, `y` counted down from the top of a stage of that height. */
export function drawSmall({ name, act, coat }: Small, pet: SmallPlaced, height: number, point: (x: number, y: number, color: string) => void): void {
  const colors: Record<string, string | undefined> = { ...helperColors(coat), C: '#d9d4c8', c: '#a59f92', Y: '#ffd84a' }
  if (pet.art === 'ghost') {
    colors.W = GHOSTS[act === 'failed' ? 'failed' : 'done'][pet.fade]
    colors.Y = act === 'failed' ? undefined : pet.fade === 0 ? '#ffd84a' : '#8d7a35'
  }
  if (pet.isBlinking) colors.K = colors.B
  const hat = pet.art === 'stand' || pet.art === 'walk' || pet.art === 'joy' ? hatOf(name) : undefined
  const drawing: readonly string[] = SMALL_ART[pet.art][pet.frame]!
  const left = pet.x - ((drawing[0]?.length ?? SMALL_WIDTH) - SMALL_WIDTH) / 2
  drawing.forEach((line, row) => [...line].forEach((letter, x) => {
    const color = row === 0 && letter === 'B' && hat !== undefined ? hat : colors[letter]
    if (color !== undefined) point(left + x, height - pet.up - HEIGHT + row, color)
  }))
}

/** The word above its head, when the band has a single lane and so room for one. */
export function tagOf({ name, act, coat }: Small, pet: SmallPlaced): { column: number; text: string; color: string } | null {
  const said: Partial<Record<Helper['act'], string>> = {
    asleep: 'zZ', dizzy: 'ouch', dance: 'la la', fight: ['pow!', 'bam!', 'biff!'][pet.frame]!, done: 'done!', failed: 'oh no',
  }
  // What jumps or rises needs the room itself.
  if (pet.art === 'ghost' || pet.art === 'gone' || pet.up > 0) return null
  const text = (pet.art === 'walk' ? undefined : said[act]) ?? name.slice(0, SMALL_WIDTH)
  return { column: pet.x + Math.floor((SMALL_WIDTH - text.length) / 2), text, color: act === 'fight' ? '#ffd84a' : helperColors(coat).B! }
}
