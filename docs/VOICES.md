# NPC voices

Spoken lines for the named NPCs (issue #178). The voices are AI-generated and provisional. The 30 dialogue lines are
recorded in English and French (2026-12-24, Farok 2026-12-25); other languages play the English voice and show their own text.

## In game

- `sietchSays` and `basharSays` call `npcVoice` (`dune_npc_voice.js`) with the chat line.
- The sound plays at the NPC, only for the player spoken to, on the "Voice/Speech" slider, within 16 blocks.
- One line at a time; a player hears the same line again after 30 seconds at the earliest.
- The player's language is used when its files exist, else English.
- Easter egg (`dune_lisan.js`): craft, kill, drop or pick up something within 10 blocks of Stilgar on Arrakis and he
  shouts "Lisan al-Gaib!" to everyone within 32 blocks, one shout at a time. Saying the name in the chat works too.
  The four shouts are the English files in every language.
- The chat line is the text of what is said. The vanilla subtitle ("Fremen Naib speaks") is in the 11 languages.

## Generate the voices

1. Connect the ElevenLabs account and subscribe to a paid plan **before** generating (see Terms).
2. One ElevenLabs library voice per speaker, listed below; the ids are in `tools/voices/lines.json`. Keep the same
   voice for new lines. Never clone a voice, never imitate an actor, and reject any voice that sounds like someone
   from the films. The pilot used `eleven_v4` with a short direction tag, such as `[cold, final]`.
3. `python tools/build_voices.py --dry-run` lists the lines: 12 pilot lines, 904 characters in English
   (985 in French). `--batch all`: 34 lines, 2631 characters (2852). Do not use a model marked beta or alpha.
4. Save each take as `<id>.mp3` in one folder per language, outside the repository.
5. `FFMPEG=... python tools/build_voices.py <folder>` (French: `--locale fr_fr`), then `git add server/kubejs`,
   `python tools/sync_pack_kubejs.py`, `packwiz refresh` in `pack/`.

| Speaker | Library voice |
|---|---|
| fremen_naib | Edward - Reserved, Calm and Wise |
| worm_master | Matthew Schmitz - Rich, Old Storyteller |
| smuggler_boss | Charmion - Soft and husky |
| smuggler_contact | Callum - Husky Trickster |
| atreides_officer | Eliza - Elegant & Lovely |
| harkonnen_officer | Oxley - Evil Character |
| planetologist | Maria - Manchester Literary Narrator |
| sardaukar_bashar | Edward - British, Dark, Low |
| reverend_mother | Beatrice - Mature, Gentle and Engaging |
| farok | English: Arkadius - Old Storyteller; French: Zion Aquila - Deep, Aged & Warm |

English comes first (the issue names no language); the French texts are ready. Lines that hold a value (price,
destination, order) are not voiced: they cannot be recorded as they are.

## Terms (ElevenLabs, read on 2026-12-24)

| Question | Answer |
|---|---|
| Free plan | Non-commercial only, no commercial licence, and attribution when shared. Not for released files. |
| Paid plan (Starter and up) | Commercial licence, no attribution found. Beta Services excluded. |
| Free takes, after subscribing | Audio made outside a paid subscription stays non-commercial. |
| Ownership | "As between you and ElevenLabs, you retain all rights in and to your Output." |
| Redistribution in a mod | Neither granted nor forbidden explicitly. |
| Limits | No voice of a real person without consent; disclose AI where the law asks; do not remove watermarks, metadata or provenance signals; do not give others the output on more permissive terms than yours. |

Sources: [terms (EEA)](https://elevenlabs.io/terms-of-use-eu) (updated 2026-10-09),
[publishing content](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform),
[pricing](https://elevenlabs.io/pricing), [use policy](https://elevenlabs.io/use-policy).

What this means for the pack:

- The voice files are not under CC BY-SA or GPL: `server/kubejs/assets/dune_voice/notice.txt`.
- Say "NPC voices are AI-generated (ElevenLabs)" on the CurseForge page.
- The author decided on 2026-12-24 to ship the voices with the pack. Written confirmation from ElevenLabs support
  about a public repository has not been asked for.
- The build keeps the text metadata of the source files, but converting to OGG may drop an embedded content
  credential (C2PA). Ask support about this too.
