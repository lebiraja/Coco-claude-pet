import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

const BAND = {
  hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 12, bodyColumns: 100,
  scroll: { offset: 0, bodyRows: 12 }, view: {},
}
const mounted = (surface: string) =>
  ({ plugin: 'coco-pet', component: 'AbovePrompt', requestId: 'above-prompt', surface, props: BAND }) as never
/** The band in a terminal window with `maxRows` free. */
const terminal = (maxRows: number, isFullscreen = true) => ({
  plugin: 'coco-pet', component: 'AbovePrompt', requestId: 'above-prompt', surface: 'terminal' as const,
  props: { ...BAND, maxRows }, viewport: { columns: 105, rows: 50, isFullscreen },
}) as unknown as { plugin: string; component: 'AbovePrompt'; requestId: string; surface: 'terminal'; props: never }

/** What stands in the prompt box; a test changes it. */
const draft = { text: '' }

/** The engine beneath the mod. */
function engine(on: On) {
  draft.text = ''
  const clock = mock.clock(on, { now: 1_000_000 })
  on('prompt.read', () => ({ value: { text: draft.text, cursor: 0 } }))
  on('command.register', () => ({ value: { command: 'coco' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('tool.run', () => ({ result: {} }) as never)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  return clock
}
const START = { cwd: '/', surface: 'vscode', isInteractive: true } as never

test('a press on the head, body or feet reaches Coco', async ($, on) => {
  const clock = engine(on)
  await $.session.start(START)
  const ui = await $.ui.mount(mounted('vscode'))
  for (const [key, says] of [['head', /purr/], ['body', /Hehehe/], ['feet', /Ow!/]] as const) {
    await ui.press({ key })
    expect(says.test(JSON.stringify(await ui.drawn()))).toBe(true)
    await clock.advance(10_000)
  }
  await ui.unmount()
})

test('split, play a point, miss the next, join', async ($, on) => {
  const clock = engine(on)
  await $.session.start(START)
  const ui = await $.ui.mount(mounted('vscode'))
  await ui.press({ key: 'split' })
  await ui.press({ key: 'hit' })
  await clock.advance(1_100)
  await clock.advance(1_100)
  await ui.press({ key: 'body' })
  expect(await ui.find({ type: 'Text', text: /Rally 1/ })).toBeDefined()
  await clock.advance(1_045)
  await clock.advance(3_000)
  expect(await ui.find({ type: 'Text', text: /Missed! Rally 1 . best 1/ })).toBeDefined()
  await ui.press({ key: 'split' })
  expect(await ui.find({ key: 'feed' })).toBeDefined()
  await ui.unmount()
})

test('Coco follows the main turn and not a subagent', async ($, on) => {
  engine(on)
  await $.session.start(START)
  const ui = await $.ui.mount(mounted('vscode'))
  const end = { answer: 'ok', durationMs: 5, isAborted: false, reason: 'answer' }
  await $.turn.start({ text: 'hi', turnId: 't1' } as never)
  await $.turn.complete({ ...end, turnId: 'a1', agentId: 'x' } as never)
  const isDone = async () => /Claude is done/.test(JSON.stringify(await ui.drawn()))
  expect(await isDone()).toBe(false)
  await $.turn.complete({ ...end, turnId: 't1' } as never)
  expect(await isDone()).toBe(true)
  await ui.unmount()
})

test('the desktop app is left alone', async ($, on) => {
  engine(on)
  await $.session.start(START)
  const ui = await $.ui.mount(mounted('desktop'))
  expect(await ui.find({ type: 'Text', text: /engine/ })).toBeDefined()
  await ui.unmount()
})

type Node = { type?: string; props?: { height?: unknown }; children?: unknown[] }

/** The pictures of a tree, each with the nearest height set around it. */
function pictures(node: unknown, height?: unknown): unknown[] {
  const { type, props, children = [] } = (node ?? {}) as Node
  if (type === 'Svg') return [height]
  return children.flatMap(child => pictures(child, props?.height ?? height))
}

// The editor caps a picture at its parent's height, so in a box of no height it is never painted.
test('no picture sits in a box with a height, alone or split', async ($, on) => {
  engine(on)
  await $.session.start(START)
  const ui = await $.ui.mount(mounted('vscode'))
  expect(pictures(await ui.drawn())).toEqual([undefined])
  await ui.press({ key: 'split' })
  expect(pictures(await ui.drawn())).toEqual([undefined])
  await ui.unmount()
})

test("a background agent's tool leaves a resting Coco alone; Claude's own wakes it", async ($, on) => {
  engine(on)
  await $.session.start(START)
  const ui = await $.ui.mount(mounted('vscode'))
  const looks = async () => JSON.stringify(await ui.drawn()).match(/Coco: (\w+)/)?.[1]
  await $.tool.run({ tool: 'Bash', tool_use_id: 'u1', command: 'ls', agentId: 'a1' } as never)
  expect(await looks()).toBe('idle')
  await $.tool.run({ tool: 'Bash', tool_use_id: 'u2', command: 'ls' } as never)
  expect(await looks()).toBe('working')
  await ui.unmount()
})

test('typing brings the laptop out, a pause puts it away, and the text stays out of the state', async ($, on) => {
  const written: unknown[] = []
  const clock = engine(on)
  on('state.set', (_, e, next) => { written.push(e); return next(e) })
  await $.session.start(START)
  const ui = await $.ui.mount(mounted('vscode'))
  const look = async () => JSON.stringify(await ui.drawn()).match(/Coco: (\w+)/)?.[1]
  await clock.advance(1_000)
  expect(await look()).toBe('idle')
  draft.text = 'my secret plan'
  await clock.advance(1_000)
  expect(await look()).toBe('typing')
  await clock.advance(5_000)
  expect(await look()).toBe('idle')
  expect(JSON.stringify(written).includes('secret')).toBe(false)
  expect(JSON.stringify(await ui.drawn()).includes('secret')).toBe(false)
  await $.turn.start({ text: 'my secret plan', turnId: 't1' } as never)
  expect(await look()).toBe('proud')
  await ui.unmount()
})

test('terminal: a click on the head, body or feet reaches Coco, and one beside it does not', async ($, on) => {
  const clock = engine(on)
  await $.session.start(START)
  const ui = await $.ui.mount(terminal(10))
  const drawn = async () => JSON.stringify(await ui.drawn())
  await ui.pointer({ type: 'down', x: 90, y: 2, button: 'left' })
  expect(await drawn()).toContain('"look":"idle"')
  // The rows of the idle Coco's head, body and feet.
  for (const [y, says] of [[1, 'purr'], [2, 'Hehehe'], [3, 'Ow!']] as const) {
    await ui.pointer({ type: 'down', x: 5, y, button: 'left' })
    expect(await drawn()).toContain(says)
    await clock.advance(1_000)
    await clock.advance(1_000)
  }
  await ui.unmount()
})

test('terminal: a rally by clicks, and Coco draws each frame', async ($, on) => {
  const clock = engine(on)
  await $.session.start(START)
  const ui = await $.ui.mount(terminal(10))
  await ui.press({ key: 'split' })
  const click = () => ui.pointer({ type: 'down', x: 93, y: 2, button: 'left' })
  await click()
  await ui.advance(500)
  await clock.advance(1_100)
  await clock.advance(1_100)
  await click()
  expect(await ui.find({ type: 'Text', text: /Rally 1/ })).toBeDefined()
  await ui.press({ key: 'split' })
  expect(await ui.find({ key: 'feed' })).toBeDefined()
  await ui.unmount()
})

test('terminal: a message that names no zone does nothing', async ($, on) => {
  engine(on)
  await $.session.start(START)
  const ui = await $.ui.mount(terminal(24))
  for (const data of ['tail', { touch: 'poke' }, null]) await ui.post(data)
  expect(JSON.stringify(await ui.drawn())).toContain('"look":"idle"')
  await ui.unmount()
})

test('terminal: each touch has a digit, and a tiny window gets one line', async ($, on) => {
  const clock = engine(on)
  await $.session.start(START)
  const classic = await $.ui.mount(terminal(40, false))
  for (const key of ['head', 'body', 'feet', 'feed', 'split']) expect(await classic.find({ key })).toBeDefined()
  const keys = JSON.stringify(await classic.drawn()).match(/"hotkey":"(.)"/g)
  expect(keys).toEqual(['1', '2', '3', '4', '5'].map(key => `"hotkey":"${key}"`))
  await classic.unmount()
  const tiny = await $.ui.mount(terminal(4))
  expect(await tiny.find({ type: 'Client' })).toBeUndefined()
  await tiny.press({ key: 'feed' })
  expect(await tiny.find({ type: 'Text', text: /Coco .*Nom nom nom/ })).toBeDefined()
  await tiny.press({ key: 'split' })
  await tiny.press({ key: 'hit' })
  await clock.advance(1_100)
  expect(await tiny.find({ type: 'Text', text: /Here it comes!/ })).toBeDefined()
  await tiny.unmount()
})

test('terminal: the prompt text stays out of what is drawn', async ($, on) => {
  const clock = engine(on)
  await $.session.start(START)
  const ui = await $.ui.mount(terminal(24))
  await clock.advance(1_000)
  draft.text = 'my secret plan'
  await clock.advance(1_000)
  const drawn = JSON.stringify(await ui.drawn())
  expect(drawn).toContain('"look":"typing"')
  expect(drawn.includes('secret')).toBe(false)
  await ui.unmount()
})

test('terminal: a small Coco for each subagent, and a count when there is no picture', async ($, on) => {
  const clock = engine(on)
  const agents = [
    { id: 'a1', type: 'Explore', status: 'running', description: 'my secret plan' },
    { id: 'a2', type: 'general-purpose', status: 'running', description: '' },
  ]
  on('agent.list', () => ({ value: agents }) as never)
  await $.session.start(START)
  const ui = await $.ui.mount(terminal(10))
  await clock.advance(1_000)
  const drawn = async () => JSON.stringify(await ui.drawn())
  expect(await drawn()).toContain('"name":"Explore"')
  expect(await drawn()).toContain('"name":"general"')
  expect((await drawn()).includes('secret')).toBe(false)
  agents[0]!.status = 'completed'
  await clock.advance(1_000)
  expect(await drawn()).toContain('"act":"done"')
  await ui.unmount()
  const tiny = await $.ui.mount(terminal(4))
  expect(await tiny.find({ type: 'Text', text: /1 agent: 1 general/ })).toBeDefined()
  await tiny.unmount()
})
