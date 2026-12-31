<h1 align="center">Coco</h1>

<p align="center"><b>A virtual pet that lives inside Claude Code, right above your prompt.</b></p>

<p align="center"><img src="docs/coco.svg" alt="Coco walking and saying hello" width="700"></p>

Claude often needs a minute or two to work: too short to start something else, too long to just watch. Coco keeps you company in that time. You can pet it, tickle it, annoy it, feed it and play ball with it. It also shows when Claude needs you and when Claude is done.

There is no extra window to open. Coco makes no network or model calls, so it uses none of your tokens.

## Works in

| Where | Supported |
|---|---|
| Claude Code extension in Antigravity | Yes, this is where it was built and tried |
| Claude Code extension in VS Code | It should work the same way, but nobody has tried it yet |
| Claude Code in a terminal (CLI) on Windows | Yes |
| Claude Code in a terminal on Linux | Yes |
| Claude Code in a terminal on a Mac | It should work the same way, but nobody has tried it yet |
| The desktop app | Not yet |

You need a recent Claude Code. Coco was built and tested with version 2.1.358.

<p align="center"><img src="docs/terminal.png" alt="Coco in the terminal, and the twins playing ball" width="600"></p>

## Install

Run these two commands in a terminal:

```
claude plugin marketplace add allenjohn006/Coco-claude-pet
claude plugin install coco-pet@coco-claude-pet
```

Then start Coco:

- **In the terminal:** close Claude Code and run `claude` again. Coco is above the prompt.
- **In the editor:** press `Ctrl+Shift+P` (`Cmd+Shift+P` on a Mac) and run **Developer: Reload Window**. Open a Claude session and Coco is above the prompt.

Claude Code warns that the plugin may change tool calls. Coco listens to them to know when Claude is busy, and passes them on unchanged. See [Privacy](#privacy).

**Update**

```
claude plugin marketplace update coco-claude-pet
claude plugin update coco-pet@coco-claude-pet
```

**Remove**

```
claude plugin uninstall coco-pet@coco-claude-pet
```

## Play

| You do | Coco does |
|---|---|
| Click its head | Jumps for joy, and calms down if it was cross |
| Click its body | Giggles |
| Click its feet | "Ow!" |
| Keep poking | Gets annoyed, then furious, then screams, plays dead and cries |
| **Feed** | Eats, and forgives you |
| **Split** | A purple twin joins for a ball game. Press **Hit** or click Coco as the ball comes back. It gets faster |
| Type a prompt | Opens its laptop and types along, then holds it up when you send |
| Nothing for 20 seconds | Falls asleep, and is grumpy when woken |

| Claude is | Coco |
|---|---|
| Working | Stays awake and walks around |
| Waiting for your answer | Waves: "Claude needs you!" |
| Done | Jumps: "Claude is done!" |

### In the terminal

Keep the prompt box **empty** and press a key:

| Key | One Coco | Two Cocos |
|---|---|---|
| `1` | Feed | |
| `2` | Pet | |
| `3` | Tickle | |
| `4` | Poke | |
| `5` | Split | Join |
| `Space` | | Hit the ball |

A digit takes about half a second, because Claude Code first checks whether you are typing more. Once there is text in the box, all keys type as usual. To start a prompt with a digit, type on without a pause, or type a space first.

You can also click Coco in Claude Code's fullscreen layout: type `/tui fullscreen` to turn it on.

Coco is about as small as Claude's own mascot. In a very small window it becomes a single line of text, such as `Coco (o_o)`. If your system or Claude Code is set to reduce motion, Coco stands still.

### Subagents

In the terminal, each subagent that Claude is running shows as a small Coco. It comes out from behind Coco.

<p align="center"><img src="docs/subagents.png" alt="Coco with three small Cocos, for two Explore agents and one Plan agent" width="700"></p>

- Each one has its own colors. A hat shows some jobs: a safari hat for explore and research, a hard hat for plan and architect, a green cap for test, debug and review.
- They walk around, dance, do somersaults and fight: a cloud of dust, then one dances and the other is dizzy. An idle teammate sleeps.
- Five or more do a stadium wave about every 25 seconds.
- When its agent is done, it cheers, falls over and floats away as a ghost with a halo. A failed or stopped agent that Claude Code still lists leaves a grey ghost without one.
- Beside the buttons is a live count, such as `3 agents: 2 Explore, 1 Plan`. Names show above their heads while they all fit in one row.

The band grows from 4 up to 11 rows when there are many, and shrinks again. If the window has no room for all of them, the count says `(N not shown)`. The colors look best in a terminal with truecolor. With reduced motion, each act is one still picture. `/coco hide` hides them too.

An agent that lives for less than a second may be missed, and agents inside a workflow do not show. The editor panel does not show small Cocos yet.

### Without a mouse

Type `/coco` and one of these words:

`pet` `tickle` `poke` `feed` `split` `join` `hit` `hide` `show`

`/coco hide` puts Coco away and `/coco show` brings it back.

## All poses

![Coco's 14 poses in red and purple](docs/poses.png)

## Privacy

- Nothing leaves your computer: there are no network calls and no tracking.
- To open the laptop, Coco checks once a second whether the text in the prompt box has changed. The text is compared in memory only. It is never saved, logged or sent, and a test checks that it stays out of the saved state.
- To show small Cocos in the terminal, Coco asks Claude Code once a second for its list of subagents. It keeps only the id, type and status of each, not its description or prompt.
- In a ball game in the terminal, Coco listens for the space bar, and checks that the prompt box is empty. It hears no other key you type.

## If something is wrong

- **Coco does not appear:** reload the window and open a new Claude session. Run `claude plugin list` and check that `coco-pet` is enabled. Then try `/coco show`.
- **Coco is only a line of text in the terminal:** the window is too short or too narrow for the picture. Make it bigger. A tall status line takes room too.
- **Clicks do nothing in the terminal:** type `/tui fullscreen`, or use the keys.
- **A key types into the prompt instead of reaching Coco:** the prompt box must be empty. Clear it and press the key again.
- **There is no sound:** that is expected. Coco has no sounds.
- **Anything else:** [open an issue](https://github.com/allenjohn006/Coco-claude-pet/issues) with a screenshot and your version from `claude --version`.

## Change it yourself

Coco is a Claude Code mod: a plugin that draws in Claude's own interface. It is written in TypeScript, with no dependencies and no build step.

```
git clone https://github.com/allenjohn006/Coco-claude-pet
claude plugin marketplace add ./Coco-claude-pet
claude plugin install coco-pet@coco-claude-pet
```

If you already installed Coco from GitHub, uninstall it and run `claude plugin marketplace remove coco-claude-pet` first. Claude Code then reads your copy, so reload the window to see a change.

| File | What it holds |
|---|---|
| `hooks/sprites.ts` | The poses, one letter for each pixel. Edit these to change the art |
| `hooks/art.ts` | Colors, moving parts and the editor's picture |
| `hooks/mini.ts` | The small poses for the terminal, one letter for each point |
| `hooks/cells.ts` | The terminal's picture, made of block characters |
| `hooks/terminal.tsx` | Runs the picture inside the terminal |
| `hooks/crowd.ts` | The small Cocos: who is here, where each goes and what it does |
| `hooks/small.ts` | How a small Coco looks and moves |
| `hooks/space.ts` | Where things fit in the terminal |
| `hooks/mood.ts` | How Coco feels: patience, sleep, walking |
| `hooks/rally.ts` | The rules of the ball game |
| `hooks/register.tsx` | Listens to Claude Code and draws the panel |

Check your change:

```
claude plugin validate .
claude plugin test .
```

The reasons behind the design are in [docs/decisions](docs/decisions), and what comes next is in [docs/STATUS.md](docs/STATUS.md).

## Credits and license

Made by [Allen](https://github.com/allenjohn006), who designed Coco with Gemini. The code was written with Claude Code.

Released under the [MIT License](LICENSE): you may use, change and share it, as long as you keep the license text.

Coco is an unofficial fan project. It is not made or endorsed by Anthropic.
