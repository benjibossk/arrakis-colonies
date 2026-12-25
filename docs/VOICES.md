# NPC voices

Spoken lines for the named NPCs (issue #178). The voices are AI-generated and provisional. The 27 dialogue lines are
recorded in English and French (2026-12-24), and the 3 lines of Farok (2026-12-25, made offline, see below); other
languages play the English voice and show their own text.

## In game

- `sietchSays` and `basharSays` call `npcVoice` (`dune_npc_voice.js`) with the chat line.
- The sound plays at the NPC, only for the player spoken to, on the "Voice/Speech" slider, within 16 blocks.
- One line at a time; a player hears the same line again after 30 seconds at the earliest.
- The player's language is used when its files exist, else English.
- Easter egg (`dune_lisan.js`): craft, kill, drop or pick up something within 10 blocks of Stilgar on Arrakis and he
  shouts "Lisan al-Gaib!" to everyone within 32 blocks, one shout at a time. Saying the name in the chat works too.
  The four shouts are the English files in every language.
- The chat line is the text of what is said. The vanilla subtitle ("Fremen Naib speaks") is in the 11 languages.

## Generate the voices (ElevenLabs)

1. Connect the ElevenLabs account and subscribe to a paid plan **before** generating (see Terms).
2. One ElevenLabs library voice per speaker, listed below; the ids are in `tools/voices/lines.json`. Keep the same
   voice for new lines. Never clone a voice, never imitate an actor, and reject any voice that sounds like someone
   from the films. The pilot used `eleven_v4` with a short direction tag, such as `[cold, final]`.
3. `python tools/build_voices.py --dry-run` lists the lines: 12 pilot lines, 904 characters in English
   (985 in French). `--batch all`: the 31 ElevenLabs lines, 2244 characters (2401). Do not use a model marked beta or alpha.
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

English comes first (the issue names no language); the French texts are ready. Lines that hold a value (price,
destination, order) are not voiced: they cannot be recorded as they are.

## Voices made offline (Farok)

Farok, the Fedaykin veteran, is spoken by Piper, run on the author's machine: no account, no cost, no text sent out.
Both voices are published models; nothing is cloned and no actor is imitated.

| Language | Model ([rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices)) | Dataset licence | Settings |
|---|---|---|---|
| English | `en_US-joe-medium` | CC0 | length 1.06, pitch 0.97 |
| French | `fr_FR-upmc-medium`, speaker `pierre` | CC BY-SA 4.0 (UPMC Pierre) | length 1.06, pitch 0.93 |

Licences read in the model cards on 2026-12-25. Piper itself is GPL-3.0 and is only a tool here. The files are shared
under CC BY-SA 4.0 (`notice.txt`), and the ElevenLabs terms do not apply to them. Avoid `en_GB-alan` (not for
commercial use) and models fine-tuned from `lessac` (research licence).

1. `pip install piper-tts numpy` in a virtual environment outside the repository; download the two models
   (`.onnx` and `.onnx.json`) to a folder outside the repository.
2. `FFMPEG=... python tools/synth_voices.py <models> <takes> [--locale fr_fr]` (settings in `tools/voices/lines.json`).
3. `FFMPEG=... python tools/build_voices.py <takes> --batch local [--locale fr_fr]`, then the same last steps as above.

Takes differ from one run to the next. For the first files, 8 takes per line were made and the one a local speech
recogniser (Whisper small) understood best was kept. Nobody has listened to them yet.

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

- The ElevenLabs voice files are not under CC BY-SA or GPL: `server/kubejs/assets/dune_voice/notice.txt`.
- Say "NPC voices are AI-generated (ElevenLabs and Piper)" on the CurseForge page.
- The author decided on 2026-12-24 to ship the voices with the pack. Written confirmation from ElevenLabs support
  about a public repository has not been asked for.
- The build keeps the text metadata of the source files, but converting to OGG may drop an embedded content
  credential (C2PA). Ask support about this too.
