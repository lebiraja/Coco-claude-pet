# Agent notes

- The pet is called Coco. Until 2026-12-31 it was Pip, and the older ADRs still say so.
- Goal: a pet you play with **inside** Claude Code, on top of the prompt. No separate window or view, ever.
- Targets: the VS Code surface (Antigravity) and the terminal. Other surfaces get `next(e)`.
- Stack: Claude Code mod in TypeScript/TSX. No Node, DOM or dependencies; everything outside the module goes through `$`.
- Layout: `hooks/register.tsx` (events, drawing), `hooks/mood.ts` and `hooks/rally.ts` (pure rules), `hooks/sprites.ts` (poses as pixel grids), `hooks/art.ts` (colors, moving parts, the editor's SVG), `hooks/mini.ts` (small poses for the terminal), `hooks/cells.ts` (the terminal's picture, pure), `hooks/crowd.ts` (rules for the subagents' small Cocos, pure), `hooks/small.ts` (their art and movement), `hooks/space.ts` (where things fit in the terminal), `hooks/terminal.tsx` (runs inside the terminal's drawing loop, has no `$`), `types/index.d.ts` (state contract).
- Check before finishing: `claude plugin validate .`, `claude plugin test .` and, once Claude Code has written `.claude-plugin/types` (run `claude --plugin-dir .` once), `npx -p typescript@5.9 tsc -p .`.
- Rules change in `mood.ts` or `rally.ts`, with a test. `register.tsx` only wires them.
- The VS Code panel ignores `position`, negative margins and `hotkey`, and draws only a Button's label. It caps a picture at its parent's height, so never put an `Svg` in a box with a height. Read ADR 0004 before changing the layout.
- The stage is one picture as wide as the panel. Its places are shares of that width, in CSS: read ADR 0007.
- The terminal has no SVG. `terminal.tsx` ticks every 50 ms: keep `momentAt` cheap and draw only when it changed. Coco stays as small as Claude's mascot there. Its eyes never touch the edge of the head. Read ADR 0008 to 0010, and 0011 for the small Cocos of subagents.
- A new SVG source restarts its animation. Change it only when Coco does something.
- The art is Allen's own design. Change a pose only from a new image or on request, and keep the grids 1 letter per cell. `docs/poses.png` shows them all.
- `$` may only be passed to functions declared at the top of a file, or the mod does not load.
- In the terminal only a digit works from the prompt box as a `hotkey`; a letter types. `claude plugin test` cannot raise `ui.key`, so try the space bar by hand.
- No network or model calls. Never store, log or send prompt text: `look` and the `ui.key` hook in `register.tsx` compare it in memory only.
- Status: `docs/STATUS.md`.
