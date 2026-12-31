import { expect, test } from 'claude-code/testing'

import type { Look } from '../types'
import { colorsOf } from './art'
import { FACES, frameOf, hasRoom, momentAt, zoneAt } from './cells'
import type { Actor, Run, Scene } from './cells'
import { DRAWINGS, WALK } from './mini'
import { STAGE_ROWS } from './space'

const LOOKS = Object.keys(DRAWINGS) as Look[]
const actor = (look: Look, more: Partial<Actor> = {}): Actor =>
  ({ look, coat: 'red', says: '', from: 0, to: 0, walkMs: 0, ...more })
const scene = (more: Partial<Scene> = {}): Scene =>
  ({ columns: 80, rows: STAGE_ROWS, beat: 0, actors: [actor('idle')], ball: null, crowd: [], ...more })
const frameAt = (it: Scene, ms: number, isStill = false) => frameOf(it, momentAt(it, ms, isStill))
const lines = (frame: Run[][]) => frame.map(row => row.map(run => run.text).join(''))
const text = (frame: Run[][]) => lines(frame).join('\n')

test('every look fills the stage exactly, at every moment, even in a narrow window', () => {
  for (const columns of [14, 80]) {
    for (const look of LOOKS) {
      for (const ms of columns === 14 ? [0] : [0, 150, 450, 900, 3_900]) {
        const frame = frameAt(scene({ columns, actors: [actor(look, { says: 'Hey! I was sleeping' })] }), ms)
        expect(frame.length).toBe(STAGE_ROWS)
        for (const line of lines(frame)) expect(line.length).toBe(columns)
      }
    }
  }
})

test('Coco is as small as a mascot, and has two eyes', () => {
  const frame = frameAt(scene(), 0)
  const drawn = lines(frame).filter(line => line.trim() !== '')
  expect(drawn.length).toBe(3)
  expect(Math.max(...drawn.map(line => line.trimEnd().length)) - Math.min(...drawn.map(line => line.search(/\S/)))).toBe(12)
  const { K } = colorsOf('idle', 'red')
  expect(frame.flat().filter(run => run.color === K || run.back === K).length).toBeGreaterThan(1)
})

test('no two moods with a face of their own look the same', () => {
  const faces = (['idle', 'sleep', 'happy', 'annoyed', 'angry', 'dead', 'sad', 'eat', 'wave', 'typing', 'proud'] as const)
    .map(look => JSON.stringify(frameAt(scene({ actors: [actor(look)] }), 0, true)))
  expect(new Set(faces).size).toBe(faces.length)
})

test('it walks from one end to the other, on moving legs', () => {
  const walk = scene({ actors: [actor('idle', { from: 0, to: 1, walkMs: 1_000 })] })
  const left = (ms: number) => Math.min(...lines(frameAt(walk, ms)).map(line => line.search(/\S/)).filter(x => x >= 0))
  expect(left(0)).toBe(1)
  expect(left(500) > left(0) && left(1_000) > left(500)).toBe(true)
  expect(left(1_000)).toBe(67)
  expect(left(9_000)).toBe(left(1_000))
})

test('the bubble stays inside the window and changes side at the right end', () => {
  const at = (to: number) => lines(frameAt(scene({ actors: [actor('idle', { says: 'Claude is done!', from: to, to })] }), 0))
    .find(line => line.includes('Claude is done!'))!
  expect(at(0).indexOf('Claude')).toBeGreaterThan(12)
  expect(at(1).indexOf('Claude') + 'Claude is done!'.length).toBeLessThan(67)
})

test('with less motion every look holds still, and the ball still changes sides', () => {
  for (const look of LOOKS) {
    const still = scene({ actors: [actor(look)] })
    expect(text(frameAt(still, 0, true))).toBe(text(frameAt(still, 3_900, true)))
  }
  const rally = scene({ columns: 60, actors: [], ball: { phase: 'back', flightMs: 1_000 } })
  const ball = (ms: number) => Math.max(...lines(frameAt(rally, ms, true)).map(line => line.search(/\S/)))
  expect(ball(100)).toBe(ball(400))
  expect(ball(900)).toBeGreaterThan(ball(400))
})

test('the ball keeps its shape on its way', () => {
  const rally = scene({ columns: 60, actors: [], ball: { phase: 'out', flightMs: 1_000 } })
  // Points in each character: full blocks and halves.
  const count = (c: string) => (c === '\u2588' ? 2 : 1)
  for (let ms = 0; ms <= 1_000; ms += 50) {
    const shown = [...text(frameAt(rally, ms)).replace(/\s/g, '')]
    expect(shown.reduce((sum, c) => sum + count(c), 0)).toBe(4)
  }
})

test('a click finds the head, body and feet, and nothing beside the pet', () => {
  const at = (column: number, row: number) => zoneAt(scene(), momentAt(scene(), 0), column, row)
  expect([1, 2, 3].map(row => at(5, row))).toEqual(['head', 'body', 'feet'])
  expect(at(70, 2)).toBe(null)
  expect(at(5, 0)).toBe(null)
})

test('the picture needs room, and every look has a face for when there is none', () => {
  expect(hasRoom(6, 100, true, false)).toBe(true)
  expect(hasRoom(5, 100, true, false)).toBe(false)
  expect(hasRoom(12, 100, false, false)).toBe(true)
  expect(hasRoom(11, 100, false, false)).toBe(false)
  expect(hasRoom(20, 30, true, false)).toBe(true)
  expect(hasRoom(20, 30, true, true)).toBe(false)
  expect(Object.keys(FACES).sort()).toEqual([...LOOKS].sort())
})

test('a resting Coco is drawn when it blinks, not at every tick', () => {
  const moments = new Set<string>()
  let changes = 0
  for (let ms = 0, last = ''; ms < 4_000; ms += 50) {
    const now = JSON.stringify(momentAt(scene(), ms))
    if (now !== last) changes++
    last = now
    moments.add(now)
  }
  expect(moments.size).toBe(2)
  expect(changes).toBe(2)
})

test('every drawing has the right size, and no eye touches the edge of the head', () => {
  for (const drawing of [...LOOKS.flatMap(look => DRAWINGS[look].frames), ...WALK]) {
    expect(drawing.length).toBeLessThan(9)
    for (const line of drawing) {
      expect(line.length).toBe(12)
      expect(/(^|\.)K|K(\.|$)/.test(line)).toBe(false)
    }
  }
})

test('on a taller stage Coco stays on the ground, and is still clicked there', () => {
  const tall = scene({ rows: 8 })
  const frame = lines(frameAt(tall, 0))
  expect(frame.length).toBe(8)
  expect(frame.slice(4)).toEqual(lines(frameAt(scene(), 0)))
  expect([4, 5, 6, 7].map(row => zoneAt(tall, momentAt(tall, 0), 5, row))).toEqual([null, 'head', 'body', 'feet'])
})
