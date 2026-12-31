import type { Act, Crowd, Helper, Place } from '../types'
import { capacity, freePlaces, isSame, pathAt, perLane, walkTime } from './space'

// Claude's subagents as small Cocos: who is here, where each one goes and what it gets up to. See docs/decisions/0011.
/** The least it rests between two acts; each rest is up to two seconds longer, so they do not move in step. */
const REST_MS = 1_000
export const FIGHT_MS = 3_000
const FIGHT_FOR = 8
const DIZZY_MS = 2_000
const DANCE_MS = 2_000
const FLIP_MS = 1_200
/** So many small Cocos do a stadium wave, this often. It runs along the band for `STADIUM_MS`. */
const STADIUM_FROM = 5
export const STADIUM_EVERY_MS = 25_000
const STADIUM_MS = 3_000
/** From the end of its agent until the ghost is gone. */
export const FAREWELL_MS = 2_500

/** What the rules need to know of an agent of `$.agent.list()`. */
export type Agent = { id: string; type: string; status: string }
/** The band: its width, how many lanes the window has room for, and where Coco is. The first of `bigs` is the one they come out from behind. */
export type Band = { columns: number; maxLanes: number; bigs: readonly number[] }

export const NOBODY: Crowd = { helpers: [], waiting: [], lanes: 1, wavedAt: 0 }

const LIVE = new Set(['pending', 'running', 'waiting', 'idle'])
const isLeaving = ({ act }: Helper) => act === 'done' || act === 'failed'

export const crossMs = ({ from, spot }: Pick<Helper, 'from' | 'spot'>) => walkTime(from, spot)

/** The same text gives the same number, so a test can repeat a walk. */
function hash(text: string): number {
  let sum = 2_166_136_261
  for (const letter of text) sum = Math.imul(sum ^ letter.charCodeAt(0), 16_777_619)
  return ((sum ^ (sum >>> 13)) >>> 0) % 1_000_003
}
const pick = <T>(from: readonly T[], seed: string): T | undefined => from[hash(seed) % from.length]

/** A short name: `general-purpose` is `general`, `my-plugin:test-writer` is `test`. */
export function nameOf(type: string): string {
  const last = type.split(':').at(-1) ?? ''
  return (last.length <= 8 ? last : last.split(/[-_ ]/)[0]!).slice(0, 12)
}

/** Begins an act where it is by now, in the middle of a walk too. */
function start(helper: Helper, act: Act, ms: number | null, now: number, then: Act = 'rest'): Helper {
  const { from, spot, since } = helper
  const way = pathAt(from, spot, Math.max(0, now - since))
  const at = now - since >= crossMs(helper) ? spot : { x: Math.round(way.x * 1_000) / 1_000, lane: Math.round(way.lane) }
  return { ...helper, act, then, until: ms === null ? null : now + ms, spot: at, from: at, since: now, beat: helper.beat + 1 }
}

/** What its agent does now shows on the helper; null when the ghost has gone. */
function follow(helper: Helper, status: string | undefined, now: number): Helper | null {
  if (status !== undefined && LIVE.has(status)) {
    const act = status === 'idle' ? 'asleep' : 'rest'
    if (isLeaving(helper)) return start(helper, act, null, now)
    // On its way it first walks on: it must not fall asleep behind Coco.
    if (act === 'asleep' || helper.act === 'asleep') return helper.act === act ? helper : { ...helper, act, then: 'rest', until: null }
    if (helper.until === null || now < helper.until) return helper
    return start(helper, helper.then, helper.then === 'rest' ? null : helper.then === 'dizzy' ? DIZZY_MS : DANCE_MS, now)
  }
  if (isLeaving(helper)) return helper.until !== null && now < helper.until ? helper : null
  // The engine drops an ended agent from its list, so a missing one is done.
  return start(helper, status === 'failed' || status === 'killed' ? 'failed' : 'done', FAREWELL_MS, now)
}

const hasArrived = (helper: Helper, now: number) => helper.act === 'rest' && now - helper.since >= crossMs(helper)

function walk(helper: Helper, to: Place, now: number): Helper {
  return { ...helper, from: helper.spot, spot: to, since: now, beat: helper.beat + 1 }
}

const nearest = (from: Place, places: readonly Place[]) =>
  [...places].sort((a, b) => walkTime(from, a) - walkTime(from, b))

/** Whether nobody stands or walks between `from` and a place, once in its lane. `step` is the room each one takes. */
function isClear(from: Place, to: Place, others: readonly Helper[], step: number, now: number): boolean {
  const [left, right] = [Math.min(from.x, to.x) - step * 0.95, Math.max(from.x, to.x) + step * 0.95]
  return others.every(({ from: start, spot, since }) => {
    if (spot.lane !== to.lane) return true
    const isThere = now - since >= walkTime(start, spot)
    const began = isThere ? spot.x : start.x
    return Math.max(began, spot.x) <= left || Math.min(began, spot.x) >= right
  })
}

/** Every helper that has rested picks something to do. Changes `helpers`. */
function frolic(helpers: Helper[], places: readonly Place[], columns: number, now: number): void {
  const width = 1 / Math.max(1, perLane(columns) - 1)
  const step = width * 1.01
  const isBeside = (a: Place, b: Place) => a.lane === b.lane && !isSame(a, b) && Math.abs(a.x - b.x) <= step
  const isPlace = (spot: Place) => places.some(place => isSame(place, spot))
  helpers.forEach((_, i) => {
    const helper = helpers[i]!
    if (!hasArrived(helper, now)) return
    const seed = `${helper.id}/${helper.beat}`
    const isHome = isPlace(helper.spot)
    // It makes way at once for Coco, and finds a new place when the window changes.
    if (isHome && now - helper.since - crossMs(helper) < REST_MS + (hash(`rest${seed}`) % 3) * 1_000) return

    const resting = helpers.filter(other => other !== helper && hasArrived(other, now) && isPlace(other.spot))
    const mood = hash(seed) % 100
    const foe = resting.find(other => isBeside(other.spot, helper.spot))
    const fighting = helpers.filter(({ act }) => act === 'fight').length
    // Not more than one fight for each eight of them, or the band is all dust.
    if (isHome && foe !== undefined && mood < 45 && fighting / 2 < helpers.length / FIGHT_FOR) {
      const isWinner = hash(`fight${seed}`) % 2 === 0
      helpers[i] = start(helper, 'fight', FIGHT_MS, now, isWinner ? 'dance' : 'dizzy')
      helpers[helpers.indexOf(foe)] = start(foe, 'fight', FIGHT_MS, now, isWinner ? 'dizzy' : 'dance')
      return
    }
    const others = helpers.filter(other => other !== helper)
    const empty = places.filter(place => !helpers.some(other => isSame(other.spot, place)))
    // They keep to clear ways, so a crowd stays tidy. One that must go takes any place rather than none.
    const clear = empty.filter(place => Math.abs(place.lane - helper.spot.lane) <= 1 && isClear(helper.spot, place, others, width, now))
    const free = clear.length > 0 || isHome ? clear : nearest(helper.spot, empty).slice(0, 1)
    const besides = free.filter(place => resting.some(other => isBeside(other.spot, place)))
    // Some walk up to another one, or there would hardly be a fight.
    const to = pick(mood < 35 && besides.length > 0 ? besides : free, `to${seed}`)
    if (to !== undefined && (!isHome || mood < 74)) helpers[i] = walk(helper, to, now)
    else if (isHome) helpers[i] = mood % 2 === 0 ? start(helper, 'dance', DANCE_MS, now) : start(helper, 'flip', FLIP_MS, now)
  })
}

/** Moves those whose spot is no good: above the highest lane that is left, or asleep where no place is now. Changes `helpers`. */
function settle(helpers: Helper[], places: readonly Place[], lanes: number, now: number): void {
  helpers.forEach((helper, i) => {
    const isLost = helper.act === 'asleep' && now - helper.since >= crossMs(helper) && !places.some(place => isSame(place, helper.spot))
    if (isLeaving(helper) || (helper.spot.lane < lanes && !isLost)) return
    const to = nearest(helper.spot, places).find(place => !helpers.some(({ spot }) => isSame(spot, place)))
    if (to !== undefined) helpers[i] = walk(start(helper, helper.act === 'asleep' ? 'asleep' : 'rest', null, now), to, now)
  })
}

function freeCoat(helpers: readonly Helper[]): number {
  let coat = 0
  while (helpers.some(helper => helper.coat === coat)) coat++
  return coat
}

/** As few lanes as they need. A lane goes only when two more could leave, so the band does not jump up and down. */
function lanesFor(count: number, now: number, { columns, maxLanes, bigs }: Band): number {
  let lanes = Math.min(now, maxLanes)
  while (lanes < maxLanes && count > capacity(columns, lanes, bigs.length)) lanes++
  while (lanes > 1 && count <= capacity(columns, lanes - 1, bigs.length) - 2) lanes--
  return lanes
}

/** One look at the agents. Answers the same object when nothing changed, so nothing is redrawn. */
export function gather(crowd: Crowd, agents: readonly Agent[], band: Band, now: number): Crowd {
  const status = new Map(agents.map(agent => [agent.id, agent.status]))
  const present = crowd.helpers.flatMap(helper => follow(helper, status.get(helper.id), now) ?? [])
  const missing = agents.filter(({ id, status: its }) => LIVE.has(its) && !present.some(helper => helper.id === id))

  const lanes = lanesFor(present.length + missing.length, crowd.lanes, band)
  const places = freePlaces(band.columns, lanes, band.bigs)
  const most = capacity(band.columns, lanes, band.bigs.length)
  // In a window that became smaller the last ones go back to waiting.
  const helpers = present.slice(0, most)
  settle(helpers, places, lanes, now)
  const newcomers = agents.filter(({ id, status: its }) => LIVE.has(its) && !helpers.some(helper => helper.id === id))
  const room = most - helpers.length
  const door: Place = { x: band.bigs[0] ?? 0, lane: 0 }
  for (const { id, type } of newcomers.slice(0, room)) {
    const free = nearest(door, places.filter(place => !helpers.some(({ spot }) => isSame(spot, place))))
    // The far end of a clear way, so that the next ones need not pass it; low lanes fill up first.
    const width = 1 / Math.max(1, perLane(band.columns) - 1)
    const clear = free.filter(place => isClear(door, place, helpers.map(it => ({ ...it, from: it.spot })), width, now))
    const lowest = Math.min(...clear.map(({ lane }) => lane))
    helpers.push({
      id, name: nameOf(type), coat: freeCoat(helpers), act: 'rest', then: 'rest', until: null,
      from: door, spot: clear.filter(({ lane }) => lane === lowest).at(-1) ?? free[0] ?? door, since: now, beat: 0,
    })
  }

  let { wavedAt } = crowd
  const ready = helpers.filter(helper => hasArrived(helper, now))
  if (helpers.length < STADIUM_FROM) wavedAt = now - (now % STADIUM_EVERY_MS)
  else if (now - wavedAt >= STADIUM_EVERY_MS && ready.length >= STADIUM_FROM) {
    wavedAt = now
    for (const helper of ready) helpers[helpers.indexOf(helper)] = start(helper, 'stadium', STADIUM_MS, now)
  }
  frolic(helpers, places, band.columns, now)

  const waiting = newcomers.slice(room).map(({ type }) => nameOf(type))
  const isUnchanged = lanes === crowd.lanes && waiting.join() === crowd.waiting.join()
    && helpers.length === crowd.helpers.length && helpers.every((helper, i) => helper === crowd.helpers[i])
  return isUnchanged ? crowd : { helpers, waiting, lanes, wavedAt }
}

/** How many agents work now and of which types, such as `3 agents: 2 Explore, 1 Plan`. */
export function tally({ helpers, waiting }: Crowd, isPicture: boolean): string {
  const names = [...helpers.filter(helper => !isLeaving(helper)).map(({ name }) => name), ...waiting]
  if (names.length === 0) return ''
  const counts = new Map<string, number>()
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1)
  const types = [...counts].sort((a, b) => b[1] - a[1]).map(([name, count]) => `${count} ${name}`).join(', ')
  const unseen = isPicture && waiting.length > 0 ? ` (${waiting.length} not shown)` : ''
  return `${names.length} ${names.length === 1 ? 'agent' : 'agents'}${unseen}: ${types}`
}
