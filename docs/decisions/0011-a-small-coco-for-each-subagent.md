# 0011: A small Coco for each subagent

Status: accepted (2026-12-31)

## Finding the agents

**Problem:** Claude often runs several subagents, and the band did not show them.

**Options:** follow the events `agent.spawn` and `turn.complete`; ask `$.agent.list()` again and again.

**Choice:** ask the list once a second (`lookForHelpers` in `register.tsx`).

**Why:** the events alone miss agents that are killed or resumed. The list says what is true now.

**Consequences:** an agent that lives under a second may be missed. Workflow agents are not in the list. An ended agent leaves the list, so a missing one counts as done. Only id, type and status are read into state or drawn, never a description or prompt. It makes no model or network calls and uses no tokens.

## Size

**Problem:** there may be many agents, and Coco takes 12 characters.

**Options:** full-size Cocos; small ones.

**Choice:** small ones, 8 points wide and 4 tall (`small.ts`).

**Why:** many fit side by side, and Coco stays the main pet.

**Consequences:** a third set of art. A small one has no room for a face that shows moods, so it acts them out: walking, dancing, somersaults, fights, sleep, a stadium wave and a ghost at the end. Each has its own coat: 20 hues, then two-tone mixes, so no two are the same. A hat shows some jobs.

## Room

**Problem:** one row of small Cocos fills up.

**Options:** one taller band where they stand anywhere; lanes, one above the other.

**Choice:** lanes, from 1 to at most 5 (a stage of 4 to 11 rows), added and removed as needed (`crowd.ts`, `space.ts`).

**Why:** places in lanes never overlap, and the band is only as tall as the crowd needs. A lane goes only when the rest would hold everyone with two places to spare, so the band does not jump up and down.

They take only clear ways: up or down first, then along the lane, and never past another one. At most one fight for each eight of them runs at a time. Without these two rules a crowd of 20 looked messy.

**Consequences:** agents with no room are only counted: `(N not shown)`. Names show above heads only while there is one lane. The VS Code panel does not show small Cocos yet. `/coco hide` hides them too.
