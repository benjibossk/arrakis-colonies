# The Fremen war beyond Arrakis (proposal)

**Nothing on this page is built, except the [transport ship](ships/BLOCK_FREMEN.md).** It proposes a war dress for the Fremen, an opponent, and a place for both after the Fremen story.

## Sources

| Fact | Source |
|---|---|
| The film opens with a battle on the planet Enfeil: black sand, heavy rain | [IndieWire](https://uk.news.yahoo.com/dune-part-three-opening-battle-230228167.html), [DuneInfo](https://bsky.app/profile/duneinfo.com/post/3n3etkg6n72cl) |
| Enfeil's army was created for the film. Its armour is inspired by Japanese samurai, with moulded straw hats that shed water | [Entertainment Weekly](https://www.yahoo.com/entertainment/celebrity/fashion/articles/dune-part-three-costume-designer-183000495.html) |
| The army wears a new stillsuit: slimmer, modular, inspired by the First World War, charcoal with lighter tubes. Ordinary Fremen keep the old one | [The Zoe Report](https://www.thezoereport.com/culture/dune-part-three-costume-design) |

In the novels Enfeil is only a name, mentioned in *Dune Messiah*. The film shows a second battlefield with ruined tiered towers; no source found names its planet, so this page does not either.

## War dress

Rule of `docs/HOUSE_STYLE.md`: on Arrakis the Fremen keep the turban. The war dress is for **other worlds only**, so a player reads at once where the fighter belongs. The blue eyes stay.

Base: `garde_fr` in `tools/habitants_dune.py`, as `worm_master` already does in `tools/pnj_dune.py`.

| Part | Today (`garde_fr`) | War dress |
|---|---|---|
| Head | Turban in bands | Round dark steel helmet with a small peak, over a black hood |
| Face | Veil, goggles, nose tube | Face open under the hood, blue eyes; nose tube kept on one variant |
| Chest | Stone-coloured plates | One dark, worn breastplate, belly plates below |
| Shoulders | Pads | Pads plus a plate on the upper arm |
| Body | Sand burnous | No cape: waxed olive-brown jacket |
| Belt | Pouches | Pouches kept, more of them |
| Back | Cape | Large pack |

Colours: a new palette made with `dict(P['fr'], ...)`, as `na` and `wm` are. Charcoal for the suit, olive brown for the jacket, dark steel for the plates, the lighter `m` tube colour kept as the link with the desert dress.

Three variants are enough:

1. **Fighter**: crysknife and rifle.
2. **Marksman**: the `tir` option of `garde_fr` (satchel and eyepiece).
3. **Leader**: `fremen_naib` with the breastplate and the helmet, no cape.

The helmet is the only new shape. `casque_h` and `casque_s` in `tools/relief_pillards.py` show how to build one. It must not look like the Sardaukar helmet: round, low, with a peak and no visor.

## Opponent: the warriors of Enfeil

- Wide ribbed conical hat, metal half mask, dark neck cloth.
- Ribbed cuirass with the texture of straw and pale piping, one polished steel shoulder cap, wide black belt, skirt panels, straight sword.
- The hat makes the silhouette: it must be wider than the shoulders.
- Name them "Warrior of Enfeil" in the game. The film gives a planet, not a people, and the inspiration is Japanese armour: no real-world nation in names or texts.

Spawning can follow `server/kubejs/server_scripts/dune_pillards.js` (`PILLARDS_MAISONS`), limited to the battlefield. They are not a House: no reputation, no colony, no diplomacy.

## Place in the story

The Fremen story, "Water of the tribe", ends in act 5 with the Sardaukar camp. The war won by the Fremen already sets `dune_war_won_fremen` (`warCrown` in `dune_war.js`). The expedition starts there and also answers the line "Jihad after a Fremen or Atreides triumph" of `docs/WIKI_GAPS.md`.

1. **The call.** After the triumph a naib in war dress asks for fighters.
2. **The ship.** The team readies the transport: water, spice for the Guild, ten places.
3. **The crossing.** Short scene in the hold: prayer, amber light, then the ramp goes down.
4. **The landing.** Black beach under rain, waves of Enfeil warriors, an objective to hold.
5. **The return.** The war dress as a reward to wear, and a choice about the defeated: spare them or take tribute. Both have a cost, because the novel shows this war as a tragedy and not as a triumph.

Limits:

- PvE only. Allies from other Houses may come: the enmity is between Houses, not between friends.
- `c09` is the act 5 expedition for everyone (`docs/GAMEPLAY_DESIGN.md`). This one is the Fremen variant or a sequel, not a second mandatory trip.
- First version without a new planet: a battlefield on a planet the pack already has. A planet Enfeil comes later, if the fight is fun.
- The ship can stand as a structure at the landing place. The story must not depend on flying it until flight has been tested.

## Order of work

| Step | Size | Test |
|---|---|---|
| Fremen helmet and war dress, three variants | M | Relief preview next to the Sardaukar and the desert fighter |
| Enfeil warrior, two variants | M | Same sheet, silhouette readable from afar |
| Battlefield with the landed transport | M | Walk from the hold to the objective |
| Quest and waves after `dune_war_won_fremen` | L | Alone, then with an ally from another House |
