import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { ClaudeStatus, Crowd, Look, Pet, Rally } from '../types'
import { FULL_WIDTH, PET_HEIGHT, petSvg, rallySvg } from './art'
import { FACES, hasRoom } from './cells'
import type { Actor, Scene } from './cells'
import { NOBODY, crossMs, gather, tally } from './crowd'
import type { Band } from './crowd'
import { LAST_SPOT, follow, newPet, send, tick, touch, type, walkMs } from './mood'
import type { Touch } from './mood'
import { hit, land, newRally, wait } from './rally'
import { lanesIn, roomFor, rowsFor } from './space'

const petState = atom({ plugin: 'coco-pet', key: 'pet' } as const, newPet(0), { shape: 'pet-3' })
const rallyState = atom({ plugin: 'coco-pet', key: 'rally' } as const, null)
const bestState = atom({ plugin: 'coco-pet', key: 'best' } as const, 0)
const hiddenState = atom({ plugin: 'coco-pet', key: 'isHidden' } as const, false)
const crowdState = atom({ plugin: 'coco-pet', key: 'crowd' } as const, NOBODY)

const TICK_MS = 1_000
/** The laptop closes this long after the last change in the prompt box. */
const STOPPED_TYPING_MS = 4_000
// The editor draws a button's label and nothing else, and ignores a picture inside it. So blank buttons lie
// over the picture, in a box of no height. The picture itself must never sit in such a box: the editor caps
// a picture at its parent's height. See docs/decisions/0004.
const BLANK = '\u2003'
/** How many blanks cover the pet, and how many more cover one column of the band: a little less than it takes. */
const PET_BLANKS = 6
const BLANKS_PER_COLUMN = 0.48
const ZONES = [['head', 'pet'], ['body', 'tickle'], ['feet', 'poke']] as const
// A digit alone in an empty prompt box presses a button above it; a letter would need the band's focus first.
// Claude Code waits a moment for more text before it presses, so the ball, which needs speed, has the space bar.
const KEYS = { feed: '1', pet: '2', tickle: '3', poke: '4', split: '5' } as const
const HELP = 'pet, tickle, poke, feed, split (or join), hit, hide, show'
/** Tools that stop and wait for the person. */
const ASKS = new Set(['AskUserQuestion', 'ExitPlanMode'])

type $ = EngineInterface

async function change($: $, fn: (pet: Pet, now: number) => Pet): Promise<void> {
  const now = await $.clock.now()
  const pet = await read($, petState)
  // A write redraws the band even when it changes nothing.
  if (fn(pet, now) !== pet) await update($, petState, current => fn(current, now))
}

const touchPet = ($: $, kind: Touch) => change($, (pet, now) => touch(pet, kind, now))
const followClaude = ($: $, claude: ClaudeStatus, isDone = false) =>
  change($, (pet, now) => follow(pet, claude, now, isDone))

/** What was in the prompt box at the last look: compared here in memory, never stored, logged or sent. */
type Desk = { draft: string | undefined; typedAt: number }

async function look($: $, desk: Desk): Promise<void> {
  const at = await $.clock.now()
  // Should the box not answer, the pet must still walk and sleep.
  const { text } = await $.prompt.read().catch(() => ({ text: '' }))
  if (desk.draft !== undefined && text !== desk.draft && text !== '') desk.typedAt = at
  desk.draft = text
  const isTyping = text !== '' && at - desk.typedAt < STOPPED_TYPING_MS
  await change($, (pet, now) => tick(type(pet, isTyping, now), now))
}

/** Looks which subagents Claude has now. Asking each second also catches the ones that are stopped or resumed. */
async function lookForHelpers($: $, size: Omit<Band, 'bigs'>): Promise<void> {
  const agents = await $.agent.list().catch(() => null)
  if (agents === null) return
  const now = await $.clock.now()
  const crowd = await read($, crowdState)
  const coco = (await read($, petState)).spot / LAST_SPOT
  const isRally = (await read($, rallyState)) !== null
  const band = { ...size, bigs: isRally ? [1, 0] : [coco] }
  if (gather(crowd, agents, band, now) !== crowd) await update($, crowdState, current => gather(current, agents, band, now))
}

async function play($: $, move: (rally: Rally, now: number) => Rally): Promise<void> {
  const now = await $.clock.now()
  const before = await read($, rallyState)
  if (before === null) return
  const rally = move(before, now)
  if (rally === before) return
  await update($, rallyState, current => (current?.flight === before.flight ? rally : current))
  const score = rally.score
  await update($, bestState, best => Math.max(best, score))
  const ms = wait(rally)
  if (ms !== null) {
    $.clock.after(ms, () => void play($, (current, at) => land(current, rally.flight, at)))
  }
}

async function split($: $): Promise<void> {
  await update($, rallyState, rally => (rally === null ? newRally() : null))
  await change($, (pet, now) => ({ ...pet, touchedAt: now }))
}

function twinLooks(rally: Rally): [left: Look, right: Look] {
  if (rally.phase === 'missed') return ['happy', 'sad']
  return rally.phase === 'out' ? ['wave', 'idle'] : ['idle', 'wave']
}

/** What Coco says during a rally: news about Claude goes first. */
function rallySays(pet: Pet, rally: Rally): string {
  if (pet.look === 'cheer' || pet.look === 'wave') return pet.says
  return rally.phase === 'missed' ? 'Oh no!' : ''
}

function rallyText(rally: Rally, best: number): string {
  const score = `Rally ${rally.score} \u00b7 best ${best}`
  if (rally.phase === 'ready') return 'Hit the ball!'
  if (rally.phase === 'missed') return `Missed! ${score}`
  return score
}

/** The same scene as the editor's, for the terminal's own drawing module. */
function sceneOf(columns: number, pet: Pet, rally: Rally | null, { helpers, lanes }: Crowd): Scene {
  const rows = rowsFor(lanes)
  const crowd = helpers.map(helper => {
    const { id, name, coat, act, beat, from, spot } = helper
    return { key: id, name, coat, act, beat, from, to: spot, walkMs: crossMs(helper) }
  })
  const at = (look: Look, coat: Actor['coat'], says: string, to: number, from = to, ms = 0): Actor =>
    ({ look, coat, says, from, to, walkMs: ms })
  if (rally === null) {
    const me = at(pet.look, 'red', pet.says, pet.spot / LAST_SPOT, pet.from / LAST_SPOT, walkMs(pet))
    return { columns, rows, beat: pet.beat, actors: [me], ball: null, crowd }
  }
  const [twin, me] = twinLooks(rally)
  const actors = [at(twin, 'purple', '', 0), at(me, 'red', rallySays(pet, rally), 1)]
  return { columns, rows, beat: rally.flight, actors, ball: { phase: rally.phase, flightMs: rally.flightMs }, crowd }
}

export const register: Register = on => {
  // A background agent can outlive the turn, so its tools do not mean that Claude is busy.
  let isTurnRunning = false
  const desk: Desk = { draft: undefined, typedAt: -Infinity }
  // The band's size at its last drawing.
  const size = { columns: 80, maxLanes: 1 }
  const status = (): ClaudeStatus => (isTurnRunning ? 'working' : 'idle')

  on('session.start', async ($, e, next) => {
    const started = await next(e)
    const now = await $.clock.now()
    // A reload keeps the state but not the timers: put Coco and the ball down where they are.
    await update($, petState, pet => (pet.touchedAt === 0 ? newPet(now) : pet))
    await update($, rallyState, rally => (rally === null ? null : newRally(rally.flight + 1)))
    await $.command.register({
      name: 'coco', description: 'Play with Coco', argumentHint: '[pet|tickle|poke|feed|split|hit|hide|show]', immediate: true,
    })
    $.clock.every(TICK_MS, () => void look($, desk).then(() => lookForHelpers($, size)))
    return started
  }).catch(($, e, next) => next(e))

  on('command.run', { command: 'coco' }, async ($, e) => {
    const word = e.args.trim().toLowerCase()
    switch (word) {
      case 'pet': case 'tickle': case 'poke': case 'feed':
        await touchPet($, word)
        return { text: `Coco: ${(await read($, petState)).says}` }
      case 'split': case 'join':
        await split($)
        return { text: (await read($, rallyState)) === null ? 'One Coco again.' : 'Two Cocos! /coco hit to play.' }
      case 'hit':
        await play($, hit)
        return { text: (await read($, rallyState)) === null ? 'Split Coco first: /coco split' : 'Hit!' }
      case 'hide': case 'show':
        await update($, hiddenState, () => word === 'hide')
        return { text: word === 'hide' ? 'Coco is hidden. /coco show brings it back.' : 'Coco is back.' }
      default:
        return { text: `Try /coco with one of: ${HELP}` }
    }
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      isTurnRunning = true
      // Without a text the turn goes on from an earlier one, so there was nothing to send.
      await (e.text === '' ? followClaude($, 'working') : change($, send))
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      isTurnRunning = false
      await followClaude($, 'idle', e.reason === 'answer')
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  on('classic.PermissionRequest', async ($, e, next) => {
    await followClaude($, 'waiting')
    return next(e)
  }).catch(($, e, next) => next(e))

  // `tool.run` comes after the permission is given, so Claude no longer waits, unless the tool itself asks.
  on('tool.run', async ($, e, next) => {
    if (e.agentId === undefined) isTurnRunning = true
    await followClaude($, ASKS.has(e.tool) ? 'waiting' : status())
    const ran = await next(e)
    if (ASKS.has(e.tool)) await followClaude($, status())
    return ran
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'AbovePrompt', surface: 'vscode' }, async ($, e, next) => {
    if (e.props.hasSurvey || (await read($, hiddenState))) return next(e)
    const pet = await read($, petState)
    const rally = await read($, rallyState)
    const best = await read($, bestState)
    const { Box, Button, Svg, Text } = $.ui.resolve(e)

    const action = (key: string, label: string, press: () => Promise<void>) => (
      <Button key={key} plain dimColor label={label} onPress={press} />
    )
    // `flex-end` in a box of no height pushes the buttons up, over the picture. They come after it, so they get the clicks.
    // They reach from `left` to `right`, shares of the band: all the way of a walk, or just the pet.
    const stage = (source: string, alt: string, [left, right]: readonly [number, number], press: (kind: Touch) => Promise<void>) => {
      const blanks = BLANK.repeat(PET_BLANKS + Math.floor((right - left) * e.props.bodyColumns * BLANKS_PER_COLUMN))
      return (
        <Box flexDirection="column">
          <Svg source={source} width={FULL_WIDTH} height={PET_HEIGHT} alt={alt} />
          <Box flexDirection="column" height={0} justifyContent="flex-end">
            <Box flexDirection="row" flexWrap="nowrap">
              <Box width={3} flexShrink={0} />
              <Box flexGrow={left * 100} />
              <Box flexDirection="column" flexShrink={0}>
                {ZONES.map(([key, kind]) => <Button key={key} plain label={blanks} onPress={() => press(kind)} />)}
              </Box>
              <Box flexGrow={(1 - left) * 100} />
              <Box width={1} flexShrink={0} />
            </Box>
          </Box>
        </Box>
      )
    }

    if (rally !== null) {
      const [twin, me] = twinLooks(rally)
      const says = rallySays(pet, rally)
      return (
        <Box flexDirection="column">
          {stage(rallySvg(rally, twin, me, says), `Coco and its twin. ${says}`, [1, 1], () => play($, hit))}
          <Box flexDirection="row" gap={1} alignItems="center">
            {action('hit', 'Hit', () => play($, hit))}
            {action('split', 'Join', () => split($))}
            <Text>{rallyText(rally, best)}</Text>
          </Box>
        </Box>
      )
    }

    const [from, to] = [pet.from / LAST_SPOT, pet.spot / LAST_SPOT]
    const source = petSvg(pet.look, pet.says, pet.beat, { from, to, ms: walkMs(pet) }, e.props.bodyColumns * 6)
    return (
      <Box flexDirection="column">
        {stage(source, `Coco: ${pet.look}. ${pet.says}`, [Math.min(from, to), Math.max(from, to)], kind => touchPet($, kind))}
        <Box flexDirection="row" flexWrap="nowrap" gap={1}>
          {action('feed', 'Feed', () => touchPet($, 'feed'))}
          {action('split', 'Split', () => split($))}
        </Box>
      </Box>
    )
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'AbovePrompt', surface: 'terminal' }, async ($, e, next) => {
    if (e.props.hasSurvey || (await read($, hiddenState))) return next(e)
    const pet = await read($, petState)
    const rally = await read($, rallyState)
    const best = await read($, bestState)
    const { Box, Button, Client, Text } = $.ui.resolve(e)
    const { bodyColumns, maxRows } = e.props
    const crowd = await read($, crowdState)
    const isFullscreen = e.viewport?.isFullscreen === true
    size.columns = bodyColumns
    size.maxLanes = lanesIn(roomFor(maxRows, isFullscreen))
    const isPicture = hasRoom(maxRows, bodyColumns, isFullscreen, rally !== null)

    const action = (key: string, hotkey: string, label: string, press: () => Promise<void>) => (
      <Button key={key} plain dimColor hotkey={hotkey} label={label} onPress={press} />
    )
    const agents = tally(crowd, isPicture)
    // In one line nobody sees the ball, so Coco calls it.
    const says = rally === null ? pet.says : rallySays(pet, rally) || (rally.phase === 'back' ? 'Here it comes!' : '')
    return (
      <Box flexDirection="column">
        {isPicture && (
          <Client key="stage" module="./terminal.tsx" width={bodyColumns} height={rowsFor(crowd.lanes)}
            props={sceneOf(bodyColumns, pet, rally, crowd)} />
        )}
        <Box flexDirection="row" flexWrap="nowrap" gap={2}>
          {!isPicture && <Text wrap="end">{`Coco ${FACES[pet.look]} ${says}`.trimEnd()}</Text>}
          {rally !== null && <Button key="hit" plain dimColor label="space: Hit" onPress={() => play($, hit)} />}
          {rally === null && action('feed', KEYS.feed, 'Feed', () => touchPet($, 'feed'))}
          {rally === null && ZONES.map(([key, kind]) =>
            action(key, KEYS[kind], kind[0]!.toUpperCase() + kind.slice(1), () => touchPet($, kind)))}
          {action('split', KEYS.split, rally === null ? 'Split' : 'Join', () => split($))}
          {rally !== null && <Text wrap="end">{rallyText(rally, best)}</Text>}
          {agents !== '' && <Text wrap="end">{agents}</Text>}
        </Box>
      </Box>
    )
  }).catch(($, e, next) => next(e))

  // The space bar hits the ball while the prompt box is empty. Only this one key is heard, and only its box is checked.
  on('ui.key', { component: 'Prompt', key: 'space' }, async ($, e, next) => {
    if ((await read($, rallyState)) === null || (await read($, hiddenState))) return next(e)
    if ((await $.prompt.read()).text !== '') return next(e)
    await play($, hit)
    return {}
  }).catch(($, e, next) => next(e))

  // A click in the terminal. The message is only trusted to name a zone.
  on('ui.message', { element: 'stage' }, async ($, e, next) => {
    const zone = ZONES.find(([key]) => key === e.data)
    if (zone === undefined) return next(e)
    await ((await read($, rallyState)) === null ? touchPet($, zone[1]) : play($, hit))
    return next(e)
  })

  // Coco stands on top of the other plugins' rows.
  on('ui.render', { component: 'AbovePromptList' }, ($, e, next) => {
    const isCoco = (row: { plugin: string }) => row.plugin === 'coco-pet'
    const rows = [...e.props.rows.filter(isCoco), ...e.props.rows.filter(row => !isCoco(row))]
    return next({ ...e, props: { ...e.props, rows } })
  }).catch(($, e, next) => next(e))
}
