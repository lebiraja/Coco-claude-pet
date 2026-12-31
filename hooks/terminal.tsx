import type { ClientSurface } from 'claude-code'

import { frameOf, momentAt, zoneAt } from './cells'
import type { Ages, Scene } from './cells'

const FRAME_MS = 50

/** One stage's clock. The terminal keeps it while the scene changes. */
type Stage = { scene: Scene; ms: number; ages: Ages; shown: string }

/** Each small Coco keeps its own clock, so one that sets off does not send the others back to where they began. */
function agesIn(next: Scene, { scene, ages }: Stage): Ages {
  const beats = new Map(scene.crowd.map(({ key, beat }) => [key, beat]))
  return Object.fromEntries(next.crowd.map(({ key, beat }) => [key, beats.get(key) === beat ? ages[key] ?? 0 : 0]))
}

/** Runs inside the terminal's own drawing loop: it moves Coco between two scenes and says where a click landed. */
export default function Terminal(scene: Scene, surface: ClientSurface<{ stage: Stage }>) {
  const { Box, Text } = surface.elements
  const isNew = surface.state === undefined
  const stage: Stage = surface.state?.stage ?? { scene, ms: 0, ages: Object.fromEntries(scene.crowd.map(({ key }) => [key, 0])), shown: '' }
  if (stage.scene.beat !== scene.beat) stage.ms = 0
  if (stage.scene !== scene) stage.ages = agesIn(scene, stage)
  stage.scene = scene

  const now = () => momentAt(stage.scene, stage.ms, surface.isMotionReduced, stage.ages)
  if (isNew) {
    surface.setState({ stage })
    surface.every(FRAME_MS, () => {
      stage.ms += FRAME_MS
      for (const key of Object.keys(stage.ages)) stage.ages[key]! += FRAME_MS
      // Most ticks change nothing, and then nothing is drawn.
      if (JSON.stringify(now()) !== stage.shown) surface.setState({ stage })
    })
    surface.onPointer(event => {
      if (event.type !== 'down' || event.button !== 'left') return
      const zone = zoneAt(stage.scene, now(), event.x, event.y)
      if (zone !== null) surface.post(zone)
    })
  }

  const moment = now()
  stage.shown = JSON.stringify(moment)
  return (
    <Box flexDirection="column">
      {frameOf(scene, moment).map((runs, row) => (
        <Text key={`row${row}`} wrap="clip">
          {runs.map(({ text, color, back }) => (
            <Text {...(color !== undefined && { color })} {...(back !== undefined && { backgroundColor: back })}>{text}</Text>
          ))}
        </Text>
      ))}
    </Box>
  )
}
