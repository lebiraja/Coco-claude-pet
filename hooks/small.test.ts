import { expect, test } from 'claude-code/testing'

import type { Act } from '../types'
import { HUE_COUNT, colorsOf, helperColors } from './art'
import { frameOf, momentAt } from './cells'
import type { Actor, Scene } from './cells'
import { SMALL_ART, smallPlaced } from './small'
import type { Small } from './small'
import { bigX, capacity, freePlaces, lanesIn, rowsFor, smallX } from './space'

const ACTS: Act[] = ['rest', 'asleep', 'dance', 'flip', 'stadium', 'fight', 'dizzy', 'done', 'failed']
const at = (x: number, lane = 0) => ({ x, lane })
const small = (key: string, more: Partial<Small> = {}): Small =>
  ({ key, name: key, coat: 0, act: 'rest', beat: 0, from: at(0.5), to: at(0.5), walkMs: 0, ...more })
const coco: Actor = { look: 'idle', coat: 'red', says: '', from: 0, to: 0, walkMs: 0 }
const scene = (crowd: Small[], more: Partial<Scene> = {}): Scene =>
  ({ columns: 80, rows: 4, beat: 0, actors: [coco], ball: null, crowd, ...more })
const draw = (it: Scene, ms: number, isStill = false) => frameOf(it, momentAt(it, ms, isStill))
const text = (it: Scene, ms: number, isStill = false) => draw(it, ms, isStill).map(row => row.map(run => run.text).join('')).join('\n')

test('no two coats are the same, and none is red Coco or its twin', () => {
  const coats = Array.from({ length: HUE_COUNT * 5 }, (_, n) => helperColors(n))
  expect(new Set(coats.map(({ B, A }) => `${B}${A}`)).size).toBe(coats.length)
  const bodies = [...coats.slice(0, HUE_COUNT), colorsOf('idle', 'red'), colorsOf('idle', 'purple')].map(({ B }) => B)
  expect(new Set(bodies).size).toBe(HUE_COUNT + 2)
})

test('every drawing has the right size, and no eye touches the edge of the head', () => {
  for (const [name, drawings] of Object.entries(SMALL_ART)) {
    for (const drawing of drawings as readonly (readonly string[])[]) {
      expect(drawing.length).toBe(name === 'gone' ? 0 : 4)
      for (const line of drawing) {
        expect(line.length).toBe(name === 'cloud' ? 10 : 8)
        expect(/(^|\.)K|K(\.|$)/.test(line)).toBe(false)
      }
    }
  }
})

test('on free places they touch neither each other nor Coco, in any lane', () => {
  for (const columns of [14, 18, 40, 80, 130, 220]) {
    for (const big of [0, 0.3, 1]) {
      const places = freePlaces(columns, 4, [big])
      expect(places.length).toBeGreaterThan(capacity(columns, 4))
      for (const lane of [0, 1, 2, 3]) {
        const spans = places.filter(place => place.lane === lane).map(({ x }) => [smallX(columns, x), smallX(columns, x) + 8])
        if (lane < 2) spans.push([bigX(columns, big), bigX(columns, big) + 12])
        spans.sort((a, b) => a[0]! - b[0]!)
        spans.forEach(([start], i) => { if (i > 0) expect(start! > spans[i - 1]![1]!).toBe(true) })
        expect(spans[0]![0]! >= 0 && spans.at(-1)![1]! <= columns).toBe(true)
      }
    }
  }
})

test('25 fit: in a window of 80 columns with enough rows, and of 130 with fewer', () => {
  expect(capacity(80, lanesIn(11))).toBeGreaterThan(24)
  expect(capacity(130, lanesIn(9))).toBeGreaterThan(24)
  // The picture, the buttons and a spare row stay within what the window gives.
  for (let rows = 6; rows < 30; rows++) expect(rowsFor(lanesIn(rows)) + 2 <= rows).toBe(true)
})

test('whatever they do, the stage keeps its size', () => {
  for (const act of ACTS) {
    for (const x of [0, 1]) {
      for (let ms = 0; ms < 4_200; ms += 150) {
        for (const line of text(scene([small('Explore', { act, from: at(x), to: at(x) })]), ms).split('\n')) expect(line.length).toBe(80)
      }
    }
  }
})

test('each act but resting and sleeping moves, and none does with less motion', () => {
  for (const act of ACTS) {
    const it = scene([small('Explore', { act })])
    const shown = new Set(Array.from({ length: 20 }, (_, i) => text(it, i * 150)))
    expect([act, shown.size > 1]).toEqual([act, act !== 'rest' && act !== 'asleep'])
    expect(text(it, 0, true)).toBe(text(it, 2_500, true))
  }
})

test('in the highest lane a jump stays in sight, and a cloud at either end is whole', () => {
  for (const act of ['flip', 'stadium', 'done'] as const) {
    for (let ms = 0; ms < 1_200; ms += 50) {
      const { up } = smallPlaced(small('a', { act, from: at(0.5, 2), to: at(0.5, 2) }), { columns: 80, rows: rowsFor(3) }, ms, false)
      expect(up + 4 <= rowsFor(3) * 2).toBe(true)
    }
  }
  for (const x of [0, 1]) {
    for (let ms = 0; ms < 600; ms += 50) {
      const placed = smallPlaced(small('a', { act: 'fight', from: at(x), to: at(x) }), { columns: 80, rows: 4 }, ms, false)
      expect(placed.x - 1 >= 0 && placed.x + 9 <= 80).toBe(true)
    }
  }
})

test('the farewell: a cheer, a fall, a ghost that rises and fades, then nothing', () => {
  const steps = [0, 1_000, 1_300, 2_300, 2_400].map(ms => smallPlaced(small('a', { act: 'done' }), { columns: 80, rows: 4 }, ms, false))
  expect(steps.map(({ art }) => art)).toEqual(['joy', 'fallen', 'ghost', 'ghost', 'gone'])
  expect(steps[3]!.up).toBeGreaterThan(steps[2]!.up)
  expect(steps[3]!.fade).toBeGreaterThan(steps[2]!.fade)
  expect(text(scene([small('a', { act: 'done' })]), 2_400)).toBe(text(scene([]), 2_400))
})

test('each walks by its own clock, and wears its name while there is one lane', () => {
  const walk = { from: at(0.4), to: at(1), walkMs: 1_000 }
  const it = scene([small('Explore', walk), small('Plan', { coat: 1, ...walk })])
  const moment = momentAt(it, 0, false, { Explore: 0, Plan: 900 })
  expect(moment.crowd[1]!.x).toBeGreaterThan(moment.crowd[0]!.x)
  const names = frameOf(it, moment).flat().map(run => run.text).join('')
  expect(names.includes('Explore') && names.includes('Plan')).toBe(true)
  expect(text(scene([small('Explore', { to: at(0.5, 1) })]), 0).includes('Explore')).toBe(false)
})

test('names never run into each other', () => {
  const near = scene([small('Explore', { from: at(0.5), to: at(0.5) }), small('debugger', { from: at(0.55), to: at(0.55) })])
  expect(text(near, 0)).toContain('Explore')
  expect(text(near, 0).includes('debug')).toBe(false)
})

test('one that passes behind Coco leaves its head and hides its own name', () => {
  const shown = text(scene([small('Explore', { from: at(0), to: at(0) })]), 0)
  expect(shown.includes('Exp')).toBe(false)
  expect(shown.split('\n')[1]!.slice(0, 13)).toBe(text(scene([]), 0).split('\n')[1]!.slice(0, 13))
})
