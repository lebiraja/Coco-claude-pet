# Status

Updated 2026-12-31.

- **Small Cocos for subagents (terminal only):** each running subagent shows as a small Coco, see [ADR 0011](decisions/0011-a-small-coco-for-each-subagent.md). Checked on Linux in tmux, Claude Code 2.1.358, with faked agent lists (a test-only mod that answers `agent.list`) of 1, 5, 10, 20 and 25 agents. Also seen with real subagents: one in a fresh session came out, wore its name and left, and three at once are in `docs/subagents.png`. A session that was open before the change needs a restart.
- **Terminal on Linux:** the existing terminal version was checked the same day and works: drawing, keys 1 to 4, click, `/coco` commands and space.
- **Done:** touch reactions, irritation, sleep, Claude status, twins and ball rally, `/coco` command. Allen's art in 14 poses, walking, the laptop. 64 tests pass.
- **Seen in Antigravity by Allen:** Coco is visible after the fix; clicks on all three zones, feeding, sleep, the twins, a rally of 10.
- **Checked outside the editor:** the new pet painted and clickable, alone, split, walking and in a narrow panel, with the panel's own code on Chromium 142.
- **Installed:** 2026-12-31 from this folder (`coco-pet@coco-claude-pet`), which Claude Code reads in place.
- **Seen in Antigravity by Allen:** the new pet, full-width walks and the speech bubble.
- **Terminal (0.3.0, branch `feat/terminal`):** built and run in real Claude Code sessions on Windows, in a scripted terminal: all three touches in the tests, a real click on the feet, keys in both layouts, typing, walking and a rally. Allen found the first version too big, and the shrunk one ugly, so Coco now has poses drawn for 12 characters by 3 rows, and keys that work from an empty prompt. He has not judged these yet.
- **Next:** watch a bigger crowd of real subagents, and check SSH and a Mac. After that CI, then more games.

## Known issues
- Small Cocos: not in the VS Code panel yet.
- Small Cocos: an agent that lives under a second may be missed, and workflow agents are not in `$.agent.list()`.
- Small Cocos: a failed or stopped agent that has already left the list looks done, with a halo.
- Small Cocos: colors need truecolor to look their best.
- Terminal: the classic layout reports no clicks. Use the keys.
- Terminal: a single digit typed into an empty prompt goes to Coco if you then pause.
- Terminal: `/coco hide` lasts for the session only, as in the editor.
- The laptop opens up to a second after you start to type.
- The pet's body resembles Anthropic's Claude mascot. The repo is public, so decide on this before promoting it.
- No sound: on Windows, Claude Code has no audio player for mods. The scream is text.
- The zones follow Coco's place, not each pixel of its jump. During a walk they cover the whole way. Hovering one shows a light bar.
- A screen reader hears "Plugin button" for each zone. Feed, Split and `/coco` have real names.
- The best rally score lasts for the session only.
- Claude Code warns at install that the mod may change tool calls, because it listens to `tool.run` and permission requests. The code passes both through unchanged.
- The panel scrolls the band when all rows together get too tall. Coco plus `usage-rows` should fit, but this is unchecked.
