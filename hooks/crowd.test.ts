import { expect, test } from 'claude-code/testing'

import type { Act, Crowd, Helper } from '../types'
import { FAREWELL_MS, NOBODY, STADIUM_EVERY_MS, crossMs, gather, nameOf, tally } from './crowd'
import type { Agent, Band } from './crowd'
import { capacity, freePlaces, isSame, pathAt } from './space'

const band: Band = { columns: 130, maxLanes: 4, bigs: [0] }
const agent = (id: string, status = 'running', type = 'Explore'): Agent => ({ id, type, status })
const some = (count: number) => Array.from({ length: count }, (_, i) => agent(`agent-${i}`))

/** Looks once a second, like the mod. */
function run(crowd: Crowd, agents: Agent[], from: number, seconds: number, each: (crowd: Crowd) => void = () => {}): Crowd {
  for (let s = 0; s < seconds; s++) {
    crowd = gather(crowd, agents, band, from + s * 1_000)
    each(crowd)
  }
  return crowd
}

test('from 1 to 25 agents, each gets one helper with a coat and a place of its own', () => {
  for (let count = 1; count <= 25; count++) {
    const { helpers, waiting } = gather(NOBODY, [...some(count), agent('old', 'completed')], band, 0)
    expect([helpers.length, waiting.length]).toEqual([count, 0])
    expect(new Set(helpers.map(({ coat }) => coat)).size).toBe(count)
    expect(new Set(helpers.map(({ spot }) => `${spot.x}/${spot.lane}`)).size).toBe(count)
    // They come out from behind Coco.
    for (const { from } of helpers) expect(from).toEqual({ x: 0, lane: 0 })
  }
})

test('the band has one lane for a few, more for a crowd, and shrinks again', () => {
  const lanes = (count: number) => gather(NOBODY, some(count), band, 0).lanes
  expect([1, 5, 10, 25].map(lanes)).toEqual([1, 1, 1, 3])
  const crowd = gather(NOBODY, some(25), band, 0)
  expect(run(crowd, some(3), 1_000, 10).lanes).toBe(1)
})

test('they roam, fight, dance and flip, and no two ever stand in one place', () => {
  const acts = new Set<Act>()
  const visited = new Set<string>()
  run(NOBODY, some(6), 0, 120, ({ helpers }) => {
    const spots = helpers.map(({ spot }) => `${spot.x}/${spot.lane}`)
    expect(new Set(spots).size).toBe(helpers.length)
    spots.forEach(spot => visited.add(spot))
    helpers.forEach(({ act }) => acts.add(act))
  })
  for (const act of ['rest', 'fight', 'dance', 'dizzy', 'flip', 'stadium'] as const) expect(acts.has(act)).toBe(true)
  expect(visited.size).toBeGreaterThan(6)
})

test('even two agents get into a fight, and it has one winner', () => {
  let before: readonly Helper[] = []
  let fights = 0
  run(NOBODY, some(2), 0, 180, ({ helpers }) => {
    const begun = helpers.filter(({ act, id }) => act === 'fight' && before.find(it => it.id === id)?.act !== 'fight')
    if (begun.length > 0) {
      fights++
      expect(begun.map(({ then }) => then).sort()).toEqual(['dance', 'dizzy'])
    }
    before = helpers
  })
  expect(fights).toBeGreaterThan(0)
})

test('a stadium wave needs five, and comes now and then', () => {
  const waves = (count: number) => {
    let seen = 0
    let last = 0
    run(NOBODY, some(count), 1_000_000, 80, ({ wavedAt, helpers }) => {
      if (wavedAt !== last && helpers.some(({ act }) => act === 'stadium')) seen++
      last = wavedAt
    })
    return seen
  }
  expect(waves(4)).toBe(0)
  expect(waves(10)).toBeGreaterThan(1)
  expect(waves(10) <= 80_000 / STADIUM_EVERY_MS + 1).toBe(true)
})

test('an ended agent says farewell, then leaves, and its coat is free again', () => {
  const crowd = run(NOBODY, some(3), 0, 2)
  const [a, b, c] = some(3)
  const after = gather(crowd, [{ ...a!, status: 'completed' }, { ...b!, status: 'killed' }, c!], band, 5_000)
  expect(after.helpers.map(({ act }) => act).slice(0, 2)).toEqual(['done', 'failed'])
  const later = gather(after, [c!, agent('new')], band, 5_000 + FAREWELL_MS)
  expect(later.helpers.map(({ id }) => id)).toEqual([c!.id, 'new'])
  expect(later.helpers[1]!.coat).toBe(crowd.helpers[0]!.coat)
})

test('one that the engine has dropped is done, and stops where its walk had brought it', () => {
  const crowd = gather(NOBODY, some(1), band, 0)
  const [walking] = crowd.helpers
  const [helper] = gather(crowd, [], band, crossMs(walking!) / 2).helpers
  expect(helper!.act).toBe('done')
  expect(Math.abs(helper!.spot.x - walking!.spot.x / 2)).toBeLessThan(0.001)
})

test('a resumed agent works again, and an idle teammate sleeps', () => {
  const done = gather(gather(NOBODY, [agent('a')], band, 0), [agent('a', 'completed')], band, 1_000)
  expect(gather(done, [agent('a')], band, 2_000).helpers[0]!.act).toBe('rest')
  const idle = gather(done, [agent('a', 'idle')], band, 2_000)
  expect(idle.helpers[0]!.act).toBe('asleep')
  expect(run(idle, [agent('a', 'idle')], 3_000, 20).helpers).toEqual(idle.helpers)
})

test('too many for the window: the rest are counted, and come in as others leave', () => {
  const low = { ...band, columns: 80, maxLanes: 1 }
  const full = gather(NOBODY, some(8), low, 0)
  expect(full.helpers.length + full.waiting.length).toBe(8)
  expect(full.waiting.length).toBeGreaterThan(0)
  const ended = gather(full, some(8).slice(2), low, 1_000)
  expect(gather(ended, some(8).slice(2), low, 1_000 + FAREWELL_MS).waiting.length).toBeLessThan(full.waiting.length)
})

test('they make way for Coco', () => {
  const crowd = gather(NOBODY, some(1), band, 0)
  const { x } = crowd.helpers[0]!.spot
  const moved = gather(crowd, some(1), { ...band, bigs: [x] }, 10_000).helpers[0]!
  expect(freePlaces(130, 1, [x]).some(place => isSame(place, moved.spot))).toBe(true)
})

test('nothing changed, nothing drawn', () => {
  expect(gather(NOBODY, [], band, 0).helpers).toEqual([])
  const empty = gather(NOBODY, [], band, 0)
  expect(gather(empty, [], band, 90_000)).toBe(empty)
  const crowd = gather(NOBODY, some(3), band, 0)
  expect(gather(crowd, some(3), band, 200)).toBe(crowd)
})

test('the count names the types, and leaves out those that say farewell', () => {
  const mixed = [agent('a'), agent('b'), agent('c', 'running', 'general-purpose')]
  const crowd = gather(NOBODY, mixed, band, 0)
  expect(tally(NOBODY, true)).toBe('')
  expect(tally(crowd, true)).toBe('3 agents: 2 Explore, 1 general')
  expect(tally({ ...crowd, waiting: ['Plan'] }, true)).toBe('4 agents (1 not shown): 2 Explore, 1 general, 1 Plan')
  expect(tally(gather(crowd, mixed.slice(2), band, 1_000), true)).toBe('1 agent: 1 general')
})

test('names are short', () => {
  expect(['Explore', 'general-purpose', 'my-plugin:test-writer', 'implementer'].map(nameOf)).toEqual(['Explore', 'general', 'test', 'implementer'])
})

test('when the band shrinks a sleeper in a high lane comes down', () => {
  const asleep = some(25).map(it => ({ ...it, status: 'idle' }))
  const crowd = run(NOBODY, asleep, 0, 15)
  expect(crowd.helpers.some(({ spot }) => spot.lane === 2)).toBe(true)
  const low = gather(crowd, asleep, { ...band, maxLanes: 2 }, 20_000)
  expect(low.helpers.every(({ spot, act }) => spot.lane < 2 && act === 'asleep')).toBe(true)
  expect(low.helpers.length + low.waiting.length).toBe(25)
})

test('whatever comes, goes or is resized, everyone is in sight or counted, and no two share a place', () => {
  let seed = 1
  const random = (below: number) => { seed = (seed * 48_271) % 2_147_483_647; return seed % below }
  let agents: Agent[] = []
  let crowd = NOBODY
  let size = band
  for (let s = 0; s < 3_000; s++) {
    if (random(4) === 0) agents.push(agent(`n${s}`))
    if (random(4) === 0 && agents.length > 0) {
      const which = random(agents.length)
      agents[which] = { ...agents[which]!, status: ['running', 'idle', 'completed', 'failed', 'killed'][random(5)]! }
    }
    if (random(8) === 0) agents.splice(random(agents.length + 1), 1)
    if (agents.length > 30) agents = agents.slice(-5)
    if (random(20) === 0) size = { columns: 14 + random(200), maxLanes: 1 + random(5), bigs: random(4) === 0 ? [1, 0] : [random(11) / 10] }
    crowd = gather(crowd, agents, size, 1_000_000 + s * 1_000)

    const live = agents.filter(({ status }) => status === 'running' || status === 'idle')
    const shown = crowd.helpers.filter(({ act }) => act !== 'done' && act !== 'failed')
    expect(shown.length + crowd.waiting.length).toBe(live.length)
    expect(crowd.helpers.length <= capacity(size.columns, crowd.lanes, size.bigs.length)).toBe(true)
    expect(shown.every(({ spot }) => spot.lane < crowd.lanes)).toBe(true)
    expect(new Set(shown.map(({ spot }) => `${spot.x}/${spot.lane}`)).size).toBe(shown.length)
    expect(new Set(crowd.helpers.map(({ coat }) => coat)).size).toBe(crowd.helpers.length)
  }
})

test('a crowd is tidy: once they stand, no two of 25 walk through each other', () => {
  const agents = some(25)
  let crowd = run(NOBODY, agents, 0, 15)
  let walks = 0
  const collisions: unknown[] = []
  for (let s = 15; s < 120; s++) {
    crowd = gather(crowd, agents, band, s * 1_000)
    for (const ms of [0, 300, 600, 900]) {
      const now = s * 1_000 + ms
      const spots = crowd.helpers.map(helper => {
        if (now - helper.since < crossMs(helper)) walks++
        return pathAt(helper.from, helper.spot, now - helper.since)
      })
      spots.forEach((a, i) => spots.slice(i + 1).forEach(b => {
        // Side by side in one lane they are a fourteenth of the band apart.
        if (a.lane === b.lane && Math.abs(a.x - b.x) <= 0.06) collisions.push([now, a, b])
      }))
    }
    expect(crowd.helpers.filter(({ act }) => act === 'fight').length < 10).toBe(true)
  }
  expect(collisions).toEqual([])
  expect(walks).toBeGreaterThan(50)
})

test('the dead are gone: three seconds after 25 agents end, nobody is left', () => {
  const crowd = run(NOBODY, some(25), 0, 15)
  const ended = some(25).map((it, i) => ({ ...it, status: ['completed', 'failed', 'killed'][i % 3]! }))
  expect(tally(gather(crowd, ended, band, 15_000), true)).toBe('')
  const after = run(crowd, ended, 15_000, 4)
  expect([after.helpers.length, after.waiting.length, after.lanes]).toEqual([0, 0, 1])
  // The engine keeps ended agents in its list for a while: they must not come back.
  expect(run(after, ended, 19_000, 60).helpers).toEqual([])
})
