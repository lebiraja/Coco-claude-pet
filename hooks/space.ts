import type { Place } from '../types'

// Where things fit in the terminal's band. Lengths are in characters; a place is a share of the width and a lane.
export const EDGE = 1
export const PET_WIDTH = 12
export const PLACE = PET_WIDTH + 2 * EDGE
export const SMALL_WIDTH = 8
/** The fewest rows of the stage: Coco, or one lane of small ones, with room to jump. */
export const STAGE_ROWS = 4
const LANE_ROWS = 2
const MAX_LANES = 5
/** With fewer free rows than this Coco is one line of text, so it never fills a small window. */
const PICTURE_FROM_ROWS = 6
/** Coco reaches this many lanes high, and hides at most this many places in each. */
const COCO_LANES = 2
const COCO_HIDES = 3

export const bigX = (columns: number, share: number) => EDGE + Math.round((columns - PLACE) * share)
export const smallX = (columns: number, share: number) => EDGE + Math.round((columns - SMALL_WIDTH - 2 * EDGE) * share)
/** From two lanes up, a row above the top one gives its jumps some room. */
export const rowsFor = (lanes: number) => (lanes === 1 ? STAGE_ROWS : lanes * LANE_ROWS + 1)

/** On the main screen the band may take the whole window; Coco asks for half of it. */
export const roomFor = (maxRows: number, isFullscreen: boolean) => (isFullscreen ? maxRows : Math.floor(maxRows / 2))

/** How many lanes the window has room for, with the buttons and a spare row. */
export function lanesIn(rows: number): number {
  let lanes = MAX_LANES
  while (lanes > 1 && rowsFor(lanes) + PICTURE_FROM_ROWS - STAGE_ROWS > rows) lanes--
  return lanes
}
export const hasRows = (rows: number) => rows >= PICTURE_FROM_ROWS

/** How many small Cocos fit side by side. */
export const perLane = (columns: number) => Math.max(1, Math.floor((columns - 2 * EDGE + 1) / (SMALL_WIDTH + 1)))

/** How many small Cocos fit in so many lanes wherever the big ones are, with one place free to walk to. */
export const capacity = (columns: number, lanes: number, bigs = 1) =>
  Math.max(0, lanes * perLane(columns) - Math.min(lanes, COCO_LANES) * Math.min(perLane(columns), COCO_HIDES * bigs) - 1)

/** How long a small Coco takes to cross the whole band, and to change lanes. */
const CROSS_MS = 9_000
const LANE_MS = 400

export const walkTime = (from: Place, to: Place) =>
  Math.round(Math.abs(to.x - from.x) * CROSS_MS + Math.abs(to.lane - from.lane) * LANE_MS)

/** Where a walk has come to after `ms`: first straight up or down to the lane, then along it, so it crosses nobody. */
export function pathAt(from: Place, to: Place, ms: number): Place {
  const climb = Math.abs(to.lane - from.lane) * LANE_MS
  if (ms < climb) return { x: from.x, lane: from.lane + ((to.lane - from.lane) * ms) / climb }
  const along = Math.abs(to.x - from.x) * CROSS_MS
  const done = along === 0 ? 1 : Math.min(1, (ms - climb) / along)
  return { x: from.x + (to.x - from.x) * done, lane: to.lane }
}

export const isSame = (a: Place, b: Place) => a.x === b.x && a.lane === b.lane

/** Where small Cocos can stand side by side, clear of the big ones, which are shares of the width. */
export function freePlaces(columns: number, lanes: number, bigs: readonly number[]): Place[] {
  const count = perLane(columns)
  const isClear = (x: number) => bigs.every(big => {
    const [small, large] = [smallX(columns, x), bigX(columns, big)]
    return small + SMALL_WIDTH < large || small > large + PET_WIDTH
  })
  return Array.from({ length: lanes }, (_, lane) => Array.from({ length: count }, (__, i) => ({ x: count === 1 ? 0.5 : i / (count - 1), lane })))
    .flat().filter(({ x, lane }) => lane >= COCO_LANES || isClear(x))
}
