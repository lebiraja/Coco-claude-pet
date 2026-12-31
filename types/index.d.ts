export type Look =
  | 'idle' | 'working' | 'sleep' | 'happy' | 'giggle' | 'hurt' | 'annoyed' | 'angry' | 'scream'
  | 'dead' | 'sad' | 'grumpy' | 'eat' | 'wave' | 'cheer' | 'typing' | 'proud'

/** What Claude is doing, as far as Coco knows. */
export type ClaudeStatus = 'idle' | 'working' | 'waiting'

export type Pet = {
  look: Look
  /** When a passing look ends; null for one that stays. */
  until: number | null
  /** What Coco says beside itself. */
  says: string
  /** 0 to 100, as of `irritatedAt`; it falls with time. */
  irritation: number
  irritatedAt: number
  touchedAt: number
  claude: ClaudeStatus
  /** The person is writing a prompt. What they write is never kept. */
  isTyping: boolean
  /** Where it stands or walks to, in steps from the left edge, and where that walk began. */
  spot: number
  from: number
  walkedAt: number
  heading: 1 | -1
  /** Grows with each reaction, so the same animation plays again. */
  beat: number
}

export type Rally = {
  /** ready: you hold the ball. out: it flies to the left twin. back: it flies to you. missed: it fell. */
  phase: 'ready' | 'out' | 'back' | 'missed'
  score: number
  /** When the ball reaches the twin it flies to. */
  lands: number
  flightMs: number
  /** Names the current flight, so an old timer does nothing. */
  flight: number
}

/** Where a small Coco stands: a share of the band's width, and a lane counted up from the ground. */
export type Place = { x: number; lane: number }

/** What a small Coco is up to. done and failed are its farewell. */
export type Act = 'rest' | 'asleep' | 'dance' | 'flip' | 'stadium' | 'fight' | 'dizzy' | 'done' | 'failed'

/** A small Coco that stands for one of Claude's subagents. */
export type Helper = {
  /** Its agent's id. */
  id: string
  /** Its agent's type, cut short. */
  name: string
  /** Which of the helpers' coats it wears: no two wear the same. */
  coat: number
  act: Act
  /** When the act ends, null for one that lasts, and the act after it. */
  until: number | null
  then: Act
  /** Where it stands or walks to, where that walk began, and when it or the act began. */
  spot: Place
  from: Place
  since: number
  /** Grows with each walk and act, so the movement starts again. */
  beat: number
}

export type Crowd = {
  helpers: Helper[]
  /** The types of the agents with no room in the band. */
  waiting: string[]
  lanes: number
  /** When they last did a stadium wave. */
  wavedAt: number
}

declare module 'claude-code' {
  interface PluginState {
    'coco-pet': { pet: Shaped<Pet>; rally: Rally | null; best: number; isHidden: boolean; crowd: Crowd }
  }
}
