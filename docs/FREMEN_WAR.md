# The Fremen war beyond Arrakis (proposal)

**Built: the [transport ship](ships/BLOCK_FREMEN.md) and the [war dress](#war-dress). Neither has been tested in the game.** The rest is a proposal: an opponent, and a place for all of it after the Fremen story.

## Sources

| Fact | Source |
|---|---|
| The film opens with a battle on the planet Enfeil: black sand, heavy rain | [IndieWire](https://uk.news.yahoo.com/dune-part-three-opening-battle-230228167.html), [DuneInfo](https://bsky.app/profile/duneinfo.com/post/3n3etkg6n72cl) |
| Enfeil's army was created for the film. Its armour is inspired by Japanese samurai, with moulded straw hats that shed water | [Entertainment Weekly](https://www.yahoo.com/entertainment/celebrity/fashion/articles/dune-part-three-costume-designer-183000495.html) |
| The army wears a new stillsuit: slimmer, modular, inspired by the First World War, charcoal with lighter tubes. Ordinary Fremen keep the old one | [The Zoe Report](https://www.thezoereport.com/culture/dune-part-three-costume-design) |

In the novels Enfeil is only a name, mentioned in *Dune Messiah*. The film shows a second battlefield with ruined tiered towers; no source found names its planet, so this page does not either.

## War dress

Rule of `docs/HOUSE_STYLE.md`: on Arrakis the Fremen keep the turban. The war dress is for **other worlds only**, so a player reads at once where the fighter belongs. The blue eyes stay.

**Built, and given to players.** The naib of a sietch gives the player set (see "How to obtain it"). No fighter wears the dress in the world yet.

### Characters

`tools/tenue_guerre_fremen.py` draws three variants. `habitants_dune.py` calls it, so a full regeneration keeps them.

| Variant | Marker | Relief | Told apart by |
|---|---|---|---|
| Fighter | `dune:fremenwar/knight` | `fw_garde` | Black cowl, large pack |
| Marksman | `dune:fremenwar/archer` | `fw_tireur` | Olive cowl, eyepiece, rifle case on the back, satchel |
| Leader | `dune:fremenwar/noble` | `fw_chef` | Copper helmet edge, brick scarf and sash, crysknife |

`fremenwar` is a marker house, not a playable House. To dress an entity, give it the marker, as for the other characters.

### Player set

`dune:fremen_war_helmet`, `_chestplate`, `_leggings` and `_boots`: the outfit of the Fighter (`fw_garde`), cut by slot by `tools/tenues_joueur.py`; icons by `tools/armures_dune.py`, registration in `server/kubejs/startup_scripts/dune_armures.js`.

- Defense 3/7/6/2, as Atreides and Harkonnen, with toughness 1. The desert set is 2/6/5/2.
- A full set recycles water: `isStillsuit` accepts every `dune:fremen_` item.
- Same volumes and same pixels as the Fighter. The face stays the player's.
- One set for the three variants.

### Seen and invented

| Seen in the film images | Invented |
|---|---|
| Round dark steel bowl, polished edge, short peak, no visor | Helmet from behind, low neck guard |
| Black cowl, scarf on the chest, open face, blue eyes | Olive cowl of the marksman |
| Smooth worn breastplate, belly plates, wide belt, pouches | Eyepiece, satchel and way of carrying the case |
| Waxed olive cloth at the shoulders, oval plate on the upper arm | Every sign of rank: copper edge, brick scarf and sash |
| Bundles of lighter tubes at shoulders, arms, waist and thighs | Exact place and number of the tubes |
| Large pack, small cord box on the right hip | Details of the pack; what the cord box does in the game (nothing) |

The images are brightened, so all tints are estimates.

### How to obtain it

Coded in `server/kubejs/server_scripts/dune_sietch.js` (`dressTalk`, `dressBuy`). It comes after the end of the current progression.

1. **Who:** players sworn to the Fremen (`getFaction(p) == 'fremen'`) who served in the war. `warHonour` in `dune_war.js` already checks both, once per triumph and also after an absence.
2. **When:** after the Fremen win the war (`dune_war_won_fremen`).
3. **How:** the naib of a sietch gives the set once per player (`war_dress`). He sells back a lost piece for 4 plasteel sheets and 40 solari. It is not crafted.
4. **No other source:** no recipe, loot or trade. The set stays a proof of service.
5. **After leaving the Fremen:** the player keeps the set, but the naib no longer replaces it. Blocking the wearing itself would need a check every tick for little gain.

To decide: whether an ally from another House who fights at the landing also receives it. Recommended answer: no, give allies another reward.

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
| Fremen war dress: three variants and player set | Done | Previews checked next to the Sardaukar and the desert fighter. To do: see them in the game |
| Gift of the player set by the naib (done) | S | Sworn Fremen after a triumph, then a player of another House |
| Enfeil warrior, two variants | M | Same sheet, silhouette readable from afar |
| Battlefield with the landed transport | M | Walk from the hold to the objective |
| Quest and waves after `dune_war_won_fremen` | L | Alone, then with an ally from another House |
