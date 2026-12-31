import type { Look, Rally } from '../types'
import { SPRITES } from './sprites'
import type { Pose } from './sprites'

const CELL = 3
const GROUND = 72
const PET_WIDTH = 96
export const PET_HEIGHT = GROUND + 2
/** Wider than any panel: the editor cuts a picture down to the room there is. */
export const FULL_WIDTH = 4_000
/** Room at the pet's left for the laptop it holds up, and at its right for its longest leg. */
const LEFT_ROOM = 24
const RIGHT_ROOM = 6

export type Coat = 'red' | 'purple'
export type Colors = Record<string, string>
const COATS: Record<Coat, Colors> = {
  red: { B: '#d42b2c', A: '#e63748', D: '#a92526', P: '#e8485a' },
  purple: { B: '#8a2ea2', A: '#8f33a8', D: '#5f2075', P: '#b247c9' },
}
const FURIOUS: Record<Coat, Colors> = {
  red: { B: '#b40000', A: '#aa0000', H: '#cc2222', S: '#960000' },
  purple: { B: '#54155f', A: '#54155f', H: '#722a7d', S: '#480f52' },
}
const FIXED: Colors = { K: '#160404', W: '#e07a50', T: '#8ab4dc', G: '#a3a3a1', g: '#666664', Y: '#e8a840', y: '#c07c2c' }

/** The helpers' own colors, body and limbs, the easiest to tell apart first. Coco's red and its twin's purple are not among them. */
const HUES = [
  ['#2f7de0', '#5a9cf0'], ['#f2c21a', '#d9a400'], ['#2fa84f', '#55c472'], ['#ff8a1f', '#e06f00'], ['#ff6fb5', '#e64f9a'],
  ['#17b8b0', '#0f948e'], ['#e8e4da', '#c4beb0'], ['#9a6236', '#b97c4c'], ['#a6e22e', '#86bd16'], ['#6a5cff', '#8a7fff'],
  ['#7fd4ff', '#55b8ea'], ['#ffb38a', '#f0946a'], ['#8a939e', '#a9b1ba'], ['#0f7a5a', '#1b9a74'], ['#c9a6ff', '#ab82ee'],
  ['#9c8f1e', '#bcae3a'], ['#8ff0c0', '#62d6a0'], ['#1f4fa0', '#3a6cc4'], ['#fff07a', '#e0cf4e'], ['#ff4fe0', '#d930bc'],
] as const
export const HUE_COUNT = HUES.length

/** The colors of helper coat `n`. After the last hue the limbs take another one's, so no two coats are the same. */
export function helperColors(n: number): Colors {
  const [body, limbs] = HUES[n % HUE_COUNT]!
  const round = Math.floor(n / HUE_COUNT) % HUE_COUNT
  return { B: body, A: round === 0 ? limbs : HUES[(n + round) % HUE_COUNT]![0], K: FIXED.K! }
}

/** The color of each letter of a pose. */
export const colorsOf = (look: Look, coat: Coat): Colors =>
  ({ ...COATS[coat], ...FIXED, ...(MOTIONS[look].isFurious && FURIOUS[coat]) })

/** Cells to move a pose sideways, so its head stays over the same spot as the idle one's. */
const SHIFT: Partial<Record<Pose, number>> = { sad: 2, laptop: -4, proud: -8 }

/** Names the moving part a cell belongs to, or null for one that moves with the whole pet. */
type Part = (row: number, column: number, letter: string) => string | null
type Motion = { pose: Pose; css: string; part?: Part; isFurious?: boolean }

const upper = (row: number) => (row < 10 ? 'up' : null)
const breathe = (seconds: number) => `.up{animation:up ${seconds}s ease-in-out infinite}@keyframes up{50%{transform:translateY(2px)}}`
const blink = '.K{animation:k 4s steps(1) infinite}@keyframes k{95%{opacity:0}}'
const shake = (seconds: number) =>
  `.pet{animation:s ${seconds}s linear infinite}@keyframes s{25%{transform:translateX(-2px)}75%{transform:translateX(2px)}}`
const jump = (seconds: number) =>
  `.pet{animation:j ${seconds}s ease-out infinite}@keyframes j{0%,100%{transform:translateY(0)}45%,55%{transform:translateY(-9px)}}`
const tap = (name: string, seconds: number, delay = 0) =>
  `.${name}{animation:t ${seconds}s steps(1) ${delay}s infinite}@keyframes t{50%{transform:translateY(-3px)}}`

const standing: Motion = {
  pose: 'idle', css: breathe(2.4) + blink, part: (row, _, letter) => (letter === 'K' ? 'K' : upper(row)),
}
const MOTIONS: Record<Look, Motion> = {
  idle: standing,
  working: standing,
  sleep: { pose: 'sleep', css: breathe(4), part: row => (row < 9 ? 'up' : null) },
  happy: { pose: 'joy', css: jump(0.6) },
  cheer: { pose: 'joy', css: jump(0.5) },
  giggle: { pose: 'joy', css: shake(0.3) },
  hurt: {
    pose: 'hurt',
    css: '.pet{transform-box:fill-box;transform-origin:50% 100%;animation:h .7s ease-out both}' +
      '@keyframes h{0%{transform:translateY(0)}35%{transform:translateY(-12px) rotate(6deg)}100%{transform:translateY(0) rotate(0)}}',
  },
  annoyed: { pose: 'annoyed', css: tap('foot', 0.4), part: (row, column) => (row >= 14 && column >= 22 && column < 24 ? 'foot' : null) },
  grumpy: { pose: 'annoyed', css: shake(0.4) },
  angry: { pose: 'angry', css: shake(0.25), isFurious: true },
  scream: { pose: 'angry', css: shake(0.1), isFurious: true },
  dead: {
    pose: 'dead',
    css: '.pet{animation:f .35s ease-in both}@keyframes f{from{transform:translateY(-15px)}}' +
      '.legs{animation:l 1.1s steps(1) .5s infinite}@keyframes l{0%{transform:translateY(3px)}12%{transform:translateY(0)}24%{transform:translateY(3px)}36%{transform:translateY(0)}}',
    part: row => (row < 8 ? 'legs' : null),
  },
  sad: {
    pose: 'sad',
    css: '.T{animation:d 1.4s ease-in infinite}@keyframes d{70%{opacity:1}100%{transform:translateY(20px);opacity:0}}',
    part: (_, __, letter) => (letter === 'T' ? 'T' : null),
  },
  eat: {
    pose: 'eat',
    css: '.up{animation:up .35s steps(1) infinite}@keyframes up{50%{transform:translateY(3px)}}' +
      '.b1,.b2,.b3{animation:b .7s steps(1) both}.b2{animation-delay:.7s}.b3{animation-delay:1.4s}@keyframes b{to{opacity:0}}',
    part: (row, column, letter) =>
      letter === 'Y' || letter === 'y' ? (column >= 14 ? 'b1' : column >= 12 ? 'b2' : 'b3') : upper(row),
  },
  wave: {
    pose: 'wave',
    css: blink + '.arm{animation:a .5s steps(1) infinite}@keyframes a{50%{transform:translateX(-3px)}}',
    part: (row, column, letter) => (letter === 'K' ? 'K' : row < 4 && column < 6 ? 'arm' : null),
  },
  typing: {
    pose: 'laptop',
    css: tap('far', 0.3) + tap('near', 0.3, 0.15) + blink,
    part: (row, column, letter) =>
      letter === 'K' ? 'K' : letter === 'G' || letter === 'g' || row < 10 ? null : column < 9 ? 'far' : column < 15 ? 'near' : null,
  },
  proud: {
    pose: 'proud',
    css: blink + '.lift{animation:p .5s ease-in-out infinite}@keyframes p{50%{transform:translateY(4px)}}',
    part: (row, column, letter) => (letter === 'K' ? 'K' : row < 13 && column < 15 ? 'lift' : null),
  },
}

const rect = (x: number, y: number, width: number, height: number, color: string) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${color}"/>`

/** A pose standing on the ground. Runs of one color become one rectangle, which keeps the picture small. */
function poseSvg(pose: Pose, colors: Colors, part: Part = () => null): string {
  const rows: readonly string[] = SPRITES[pose]
  const top = GROUND - rows.length * CELL
  const groups = new Map<string, string>()
  const add = (name: string, shape: string) => groups.set(name, (groups.get(name) ?? '') + shape)
  rows.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const letter = row[x]!
      const name = part(y, x, letter)
      let end = x + 1
      while (row[end] === letter && part(y, end, letter) === name) end++
      if (letter !== '.') {
        const draw = (color: string) =>
          rect((x + (SHIFT[pose] ?? 0)) * CELL, top + y * CELL, (end - x) * CELL, CELL, color)
        // Skin lies under the eyes and the tear, for when they blink or fall.
        if (letter === 'K' || letter === 'T') add(part(y, x, 'B') ?? '', draw(colors.B!))
        add(name ?? '', draw(colors[letter]!))
      }
      x = end
    }
  })
  // Eyes last, over everything that moves with them.
  return [...groups].sort(([a], [b]) => Number(a === 'K') - Number(b === 'K'))
    .map(([name, shapes]) => (name === '' ? shapes : `<g class="${name}">${shapes}</g>`)).join('')
}

/** With no `viewBox` and a width of 100%, one unit is one pixel and `%` is a share of the real width. */
const svg = (beat: number, css: string, inside: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="${PET_HEIGHT}" ` +
  `shape-rendering="crispEdges" data-beat="${beat}"><style>.at{transform-box:view-box}${css}` +
  '@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>' +
  `<rect y="${GROUND}" width="100%" height="2" fill="#80808066"/>${inside}</svg>`

/** The place at `share` of the way from the left end of the band to the right one. */
const placeAt = (share: number) =>
  `translateX(calc(${LEFT_ROOM}px + (100% - ${LEFT_ROOM + PET_WIDTH + RIGHT_ROOM}px) * ${share.toFixed(3)}))`

/** Two pets in one picture move apart only if their styles have names of their own. */
const scoped = (css: string, id: string) => css
  .replace(/@keyframes (\w+)/g, `@keyframes ${id}$1`)
  .replace(/animation:(\w+)/g, `animation:${id}$1`)
  .replace(/\.([A-Za-z]\w*)(?=[,{])/g, `.${id} .$1`)

const escaped = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const bubbleWidth = (says: string) => Math.round(says.length * 7.6) + 20

/** A comic speech bubble beside the head, with a tail that points at it. */
function bubble(says: string, isLeft: boolean): string {
  if (says === '') return ''
  const width = bubbleWidth(says)
  const x = isLeft ? 8 - width : PET_WIDTH - 8
  const box = (grow: number, color: string) =>
    rect(x + 3 - grow, 3 - grow, width - 6 + 2 * grow, 24 + 2 * grow, color) +
    rect(x - grow, 6 - grow, width + 2 * grow, 18 + 2 * grow, color)
  const tail = [0, 1, 2].map(i => {
    const size = 9 - 3 * i
    const left = isLeft ? x + width - 15 + 3 * i + (9 - size) : x + 6 - 3 * i
    return [rect(left - 2, 27 + 3 * i, size + 4, 5, INK), rect(left, 26 + 3 * i, size, 4, PAPER)]
  })
  return `<g class="say">${box(2, INK)}${tail.map(t => t[0]).join('')}${box(0, PAPER)}${tail.map(t => t[1]).join('')}` +
    `<text x="${x + width / 2}" y="20" text-anchor="middle" font-family="Consolas,monospace" font-size="13" font-weight="700" fill="${INK}">` +
    `${escaped(says)}</text></g>`
}
export const INK = '#1d1512'
export const PAPER = '#f7f2e8'
const SAY_CSS = '.say{animation:say .18s steps(3) both}@keyframes say{from{transform:translateY(8px);opacity:0}}'

function dreams(): string {
  const z = (x: number, y: number, size: number, delay: number) =>
    `<path class="z" style="animation-delay:${delay}s" transform="translate(${x} ${y})" d="M0 1H${size}L0 ${size}H${size + 1}" ` +
    'fill="none" stroke="#e9cfc0" stroke-width="2"/>'
  return z(16, 26, 6, 0) + z(6, 14, 8, 1) + z(18, 3, 6, 2)
}
const DREAM_CSS = '.z{animation:z 3s ease-in-out infinite backwards}@keyframes z{0%{opacity:0}40%{opacity:1}100%{opacity:0}}'

/** Where the pet stands or walks to, and where that walk began: 0 is the left end of the band, 1 the right one. */
export type Walk = { to: number; from: number; ms: number }

/** One pet in its place. `id` keeps its styles apart from another pet's. */
function petAt(id: string, look: Look, coat: Coat, { to, from, ms }: Walk, says: string, isLeft: boolean) {
  const { pose, css, part } = MOTIONS[look]
  const colors = colorsOf(look, coat)
  const still = `<g class="pet">${poseSvg(pose, colors, part)}</g>${look === 'sleep' ? dreams() : ''}`
  const base = `.${id}{transform:${placeAt(to)}}` + scoped(css + (look === 'sleep' ? DREAM_CSS : '') + SAY_CSS, id)
  const wrap = (inside: string) => `<g class="at ${id}">${inside}${bubble(says, isLeft)}</g>`
  if (from === to) return { css: base, body: wrap(still) }
  // One picture holds the whole walk: two leg positions take turns on the way, then the pet stands.
  const walk =
    `.${id}{animation:${id}go ${ms}ms linear both}@keyframes ${id}go{from{transform:${placeAt(from)}}}` +
    `.wa,.wb{opacity:0;animation:wa .4s steps(1) ${ms / 400}}.wb{animation-name:wb}` +
    '@keyframes wa{0%{opacity:1}50%{opacity:0}}@keyframes wb{0%{opacity:0}50%{opacity:1}}' +
    `.still{animation:still ${ms}ms steps(1)}@keyframes still{0%,to{opacity:0}}`
  return {
    css: base + walk,
    body: wrap(`<g class="wa">${poseSvg('walkA', colors)}</g><g class="wb">${poseSvg('walkB', colors)}</g><g class="still">${still}</g>`),
  }
}

/**
 * The band with one pet. `beat` changes the source, so the editor starts the animation again for the same look.
 * `room` is the band's width in pixels, roughly: it only decides on which side the bubble fits.
 */
export function petSvg(look: Look, says: string, beat: number, walk: Walk, room: number): string {
  const isLeft = (1 - walk.to) * (room - LEFT_ROOM - PET_WIDTH - RIGHT_ROOM) < bubbleWidth(says)
  const pet = petAt('me', look, 'red', walk, says, isLeft)
  return svg(beat, pet.css, pet.body)
}

const standAt = (to: number): Walk => ({ to, from: to, ms: 0 })

/** The band with the twins at its ends and the ball between them. */
export function rallySvg(rally: Rally, twin: Look, me: Look, says: string): string {
  const left = petAt('you', twin, 'purple', standAt(0), '', false)
  const right = petAt('me', me, 'red', standAt(1), says, true)
  const ball = rect(-6, -4, 12, 8, '#e8a840') + rect(-4, -6, 8, 12, '#e8a840') + rect(-4, -4, 4, 4, '#fbe3b0')
  const near = `${LEFT_ROOM + PET_WIDTH + 6}px`
  const far = `calc(100% - ${PET_WIDTH + RIGHT_ROOM + 6}px)`
  const css = left.css + right.css
  const x = (to: string) => `transform:translateX(${to})`
  if (rally.phase === 'ready' || rally.phase === 'missed') {
    const place = rally.phase === 'ready' ? far : '70%'
    return svg(rally.flight, `${css}.x{${x(place)}}`,
      `${left.body}${right.body}<g class="at x"><g transform="translate(0 ${GROUND - 6})">${ball}</g></g>`)
  }
  const [from, to] = rally.phase === 'out' ? [far, near] : [near, far]
  const time = `${rally.flightMs}ms`
  // Sideways at an even speed, up and down along a curve: an arc from two simple moves.
  return svg(rally.flight, css +
    `.x{animation:x ${time} linear both}.y{animation:y ${time} both}@keyframes x{from{${x(from)}}to{${x(to)}}}` +
    '@keyframes y{0%{transform:translateY(50px);animation-timing-function:ease-out}' +
    '50%{transform:translateY(12px);animation-timing-function:ease-in}100%{transform:translateY(50px)}}',
  `${left.body}${right.body}<g class="at x"><g class="y">${ball}</g></g>`)
}
