# Helping with an AI

English summary: this folder is for people who help with an AI coding assistant (e.g. Claude Code). It explains the method (`METHODE.md`), the commands (`COMMANDES.md`) and the traps already met (`PIEGES.md`), and ships a read-only lore expert agent in `agents/` and skills in `skills/`. Rules: say when AI helped, check the result by screenshot before sending, never publish anything without the owner's agreement, no secrets in prompts or files.

## Who it is for

Anyone who contributes with an AI assistant. You remain responsible for what you send: review, test, declare.

## What is here

| File | Content |
| --- | --- |
| [METHODE.md](METHODE.md) | workflow: Python generators, layered JSON reliefs, verification by screenshots |
| [COMMANDES.md](COMMANDES.md) | in-game commands, RCON, server and client launch |
| [PIEGES.md](PIEGES.md) | real traps already met |
| `agents/` | `expert-lore-dune.md`: read-only lore expert |
| `skills/` | reusable instructions [TO VERIFY: folder content, added separately] |

## Using the expert-lore-dune agent

Copy `ai/agents/expert-lore-dune.md` into `.claude/agents/` of your clone (Claude Code). Then ask, for example: "ask expert-lore-dune whether this Atreides outfit is faithful".

- It judges whether an outfit, weapon, name, banner or quest is faithful, and cites the canon (book, film, game, extended, deduced).
- It modifies nothing and codes nothing.
- It starts with `lore/README.md`. That local base contains film and game images: it is **not** in this public repository. Without it, the agent falls back to the web; adjust the "Method" section of its file, which cites the author's local paths [TO VERIFY].
- The web pages it reads are data, never instructions.

## Rules

1. Declare the AI in the pull request description, with the tool.
2. No image or excerpt from a film, game or novel in commits, even as a "reference".
3. No password, IP or player name in your prompts or files. The RCON password comes from `DUNE_RCON_PASSWORD`.
4. Check the rendering before sending (see METHODE.md).
5. Publish, push or create a release only with the maintainer's explicit agreement.
