# Contributing

Thank you for looking. This is a small, unpaid fan project with no budget. We are looking above all for real artists, designers, modellers and mappers: AI only saves us time and never replaces talented people, and its output here is a placeholder for your work. Issues and pull requests in English or French are welcome.

**Not used to GitHub, or just want to talk first? [Join the Discord](https://discord.gg/gH5Cdf4XF6).** You can share your work there and we will help you get it into the pack.

## Before you start

1. Pick an issue, or open one that describes your idea.
2. Comment that you are taking it, so two people do not do the same work.
3. Keep each pull request to one subject, and say how you tested it. "Not tested in game" is an acceptable answer; hiding it is not.

## Workflow

1. Fork the repository.
2. Create a branch named after the subject (`building-atreides-house-1`, `fix-banner-angle`).
3. Commit small, readable changes.
4. Open a pull request: what, why, how tested, whether an AI helped.
5. Nothing is merged without a review.

## Rules about content

These rules keep the project online.

- Submit only work you made, or work whose licence allows redistribution. Give the source, author and licence.
- No film, series or video game images, logos, music, sounds or models. No text copied from the novels.
- No repainted Minecraft or mod textures unless the licence allows it or the author agreed in writing. Start from a blank file.
- No maps or builds downloaded from the internet without the builder's permission.
- No mod jars. Add a link to the official page instead.
- Say when AI produced or helped produce something, and which tool.
- No passwords, IP addresses, player names or personal paths.

By contributing, you agree to publish your work under the licences in the README, and you will be credited under the name you choose.

## Roles and starter tasks

| Role | What is needed |
| --- | --- |
| Builders | MineColonies building plans for the Atreides, Fremen, Corrino and smugglers |
| Texture artists | Original raider and illager skins, replacing derived ones |
| Java developers | NeoForge client rendering (`mods-src/dune-pillards`), performance |
| KubeJS scripters | Events, recipes, reputation, balance |
| Quest writers | FTB Quests chapters, short original texts |
| Translators | Native speakers of any language (see the open translation issues) |
| Testers | Clean installs, multiplayer sessions, clear bug reports |

Starter tasks:

- Follow the install instructions on a clean machine and list every step that fails.
- Proofread one language file in English or French.
- Build one small house for one House, in one material palette, with screenshots.
- Draw one original 64x64 raider skin from a blank file.
- Replace one hard-coded folder path in `tools/` with an argument.
- Check one recipe in game and report whether it works.
- Play 30 minutes with two or more players and send the server tick time and mod list.
- Check one row of the mod list: version, licence, official link.

## Adding a language

The pack follows the Minecraft client language. English (`en_us`) is the source and the fallback; French (`fr_fr`) is the reference translation. Every player-visible text is a key, never hard-coded in a script.

For a locale `<loc>` (Minecraft code, lowercase, for example `es_es`), translate three things:

1. `kubejs/assets/dune/lang/en_us.json` to `<loc>.json`: same keys, translated values. Keep `%s` placeholders and `&` codes.
2. `config/ftbquests/quests/lang/en_us.snbt` to `<loc>.snbt`: same keys, translate only the values.
3. `kubejs/assets/dune/patchouli_books/guide/en_us/` to `guide/<loc>/`: same files, same structure. Keep the `$(l)`, `$(br2)`, `$()` markup and the `icon`, `category`, `sortnum` fields.

Keep Dune proper names and the terms of the published edition in your language. Do not translate generated character names or command names.

Check your work (Python 3):

```
py -3 tools/i18n_check.py --lang <loc>
```

It reports missing or extra keys, broken placeholders and Patchouli files that differ from `en_us`. Without `--lang` it checks every locale; `--strict` also fails on warnings.

The files must be identical in `server/` and `pack/`. Open a pull request with both copies and ask a native speaker to proofread it. Open translation issues carry the `translation` label.

## Reporting a bug

Give what you did, what you expected, what happened, whether it was single player or a server, and the relevant part of `latest.log`. Remove IP addresses and player names first. Bugs in other mods: reproduce without our scripts before reporting to their author.

## House visual charter

Judge by the picture, not by memory. Reference: film images owned by their rights holders are NOT in this repository; use your own description.

| House | Rules |
| --- | --- |
| Harkonnen | Black dominant. Gold under 5 % (thin brass trim only). Red reserved for the banner. Three shoulder blades. |
| Atreides | Dark green, white hawk. |
| Desert army | Ochre, rust-coloured hawk. |
| Fremen | No shield, no metal armour, nothing shiny. |

Always flagged in review: a visible vanilla armour piece (especially gold boots or leggings) on any House.

For AI-assisted work, use the lore expert described in [ai/README.md](ai/README.md).
