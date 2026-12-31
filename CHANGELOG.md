# Changelog

## Unreleased

### Added
- Coco in the terminal (0.3.0): the same pet, moods and ball game above the prompt of the Claude Code CLI, because many people never open the editor panel ([ADR 0008](docs/decisions/0008-terminal-in-blocks.md)). It is about as small as Claude's own mascot and has its own small poses ([ADR 0010](docs/decisions/0010-hand-drawn-small-poses.md)), and one line of text in a tiny window, so it never pushes the conversation away.
- A small Coco in the terminal for each running subagent, so you can see how many work and of which types. Each has its own colors, plays with the others and leaves as a ghost when its agent ends ([ADR 0011](docs/decisions/0011-a-small-coco-for-each-subagent.md)).
- Keys for every touch in the terminal, pressed straight from an empty prompt: digits for the buttons and the space bar for the ball. Letters needed `Ctrl+X`, `Tab` first, and went into the prompt instead.
- Allen's own pet design in 14 poses, red with a purple twin, in place of the green sprout.
- Walking across the panel while Claude works, instead of hopping in place.
- A laptop that opens while you type and is held up when you send, so the pet also reacts to you.
- After a scream the pet plays dead, then cries, so too much poking has a consequence.
- Coco above the prompt, with click zones on its head, body and feet, so it can be touched directly.
- Irritation that grows with poking and fades with time, so reactions depend on how you treat it.
- Sleep, strolling, and reactions to Claude working, waiting and finishing.
- Split into twins with a timed ball rally, for short waits.
- `/coco` command, so everything works without a mouse.

### Changed
- The pet is now called Coco (it was Pip): the plugin is `coco-pet`, the command `/coco` and the repository `Coco-claude-pet`. Reinstall it under the new name.
- The pet uses the full width of the panel and also walks when nothing happens: it looked stuck in a corner.
- Reactions appear in a comic bubble beside the head, and the buttons sit below the pet.
- The pet falls asleep after 20 seconds instead of 45.
- The twins stand at both ends of the panel, so the ball crosses all of it.
- Coco's resting face has round eyes and pink cheeks: the old one looked angry, which hid its real moods.

### Fixed
- A touch during a walk stops the pet where it is, and clicks work along the whole way.
- Coco was invisible in the editor, because its picture sat in a box of no height ([ADR 0004](docs/decisions/0004-buttons-in-the-flat-box.md)).
- A background agent's tools no longer make Coco look busy after the turn has ended.
