# Economy: where solari come from and where they go

Written by `node tools/economy_doc.js` from the files; do not edit by hand. The test
`tools/test_ledger_wired.js` fails when this page is out of date, or when a script moves solari without
telling the ledger.

## The ledger

`dune:solari` is an item, so there is no single point in the game where money moves. Each path is booked
by `server_scripts/dune_ledger.js` (rules in `dune_ledger_engine.js`):

- scripts: every give and take names its source (the file name without `dune_`);
- merchants: the offers used are read when the trading screen closes;
- mobs: solari in the drops of a mob killed by a player;
- a chest filled by a loot table is counted once, when first opened or broken (`chest.` and the table; the second half of a double chest is not);
- everything else (crafted coins, gifts between players) is not a source: what a player holds
  is sampled, and what the ledger cannot explain raises an alert.

A source starting with `back.` is money given back, one starting with `xfer.` moves between players;
neither counts as a gain. The save keeps totals by player, source and day, and the last 300 lines
(14 days, 60 alerts). Nothing leaves the world folder.

Alerts only warn operators (`/dune_ledger`): no money is removed and no price moves. Thresholds:
`lines` 300, `days` 14, `alerts` 60, `bucket` 300, `ring` 12, `rate` 1500, `sourceRate` 1000, `loose` 256, `found` 2000, `loopQty` 16, `loopSum` 200.

## Scripts (number of call sites)

A row "passed on by the caller" is a helper that only forwards the name it is given.

| source | file | gives | takes | books |
|---|---|---|---|---|
| (passed on by the caller) | dune_field.js | 1 |  | 1 |
| (passed on by the caller) | dune_front.js | 1 |  |  |
| (passed on by the caller) | dune_plans.js | 1 |  | 1 |
| (passed on by the caller) | dune_pot.js | 1 |  |  |
| (passed on by the caller) | dune_smugglers.js | 1 |  |  |
| (passed on by the caller) | dune_voyages.js |  |  | 2 |
| acts | dune_acts.js |  | 1 |  |
| ambush | dune_ambush.js | 1 |  |  |
| appuis | dune_appuis.js |  | 1 |  |
| arbiter | dune_arbiter.js | 1 | 1 |  |
| arena | dune_arena.js |  | 1 | 1 |
| arrakeen | dune_arrakeen.js | 2 | 1 |  |
| assassins | dune_assassins.js |  | 3 |  |
| atomics | dune_atomics.js |  | 1 |  |
| back.arena | dune_arena.js |  |  | 1 |
| back.charter | dune_charter.js | 2 |  |  |
| back.contracts | dune_contracts.js |  |  | 1 |
| back.convoy | dune_convoy.js | 1 |  |  |
| back.council | dune_council.js |  |  | 1 |
| back.hop | dune_hop.js |  |  | 1 |
| back.lands | dune_lands.js | 2 |  |  |
| back.lands_retake | dune_lands_retake.js | 1 |  |  |
| back.outpost | dune_outpost.js | 1 |  |  |
| back.siege | dune_siege.js | 3 |  |  |
| back.siege_hold | dune_siege_hold.js | 2 |  |  |
| back.siege_wiles | dune_siege_wiles.js | 1 |  |  |
| back.smugglers | dune_smugglers.js |  |  | 1 |
| back.smugglers.shuttle | dune_shuttle.js | 1 |  |  |
| back.spr | dune_spr.js | 1 |  |  |
| banners | dune_banners.js |  | 1 |  |
| banquet | dune_banquet.js |  | 1 |  |
| battle | dune_battle.js |  |  | 1 |
| betrayal | dune_betrayal.js | 1 |  |  |
| betrayal, red | dune_betrayal.js |  | 1 |  |
| blade | dune_blade.js | 2 | 1 |  |
| boss | dune_boss.js | 1 |  |  |
| breakers | dune_breakers.js | 1 |  |  |
| campaign | dune_campaign.js | 1 | 1 |  |
| camps | dune_camps.js | 2 |  |  |
| case | dune_case.js | 1 |  |  |
| champions | dune_champions.js | 1 |  |  |
| charter | dune_charter.js | 1 | 4 |  |
| charter, green | dune_charter.js | 1 |  |  |
| choam | dune_choam.js | 1 | 3 | 2 |
| chz | dune_chz.js |  |  | 1 |
| chz_vine | dune_chz.js |  | 1 |  |
| colonywar | dune_colonywar.js | 1 |  |  |
| commission | dune_commission.js | 1 |  |  |
| company | dune_company.js |  | 1 |  |
| contracts | dune_contracts.js | 1 | 2 |  |
| convoy | dune_convoy.js | 1 | 1 |  |
| council | dune_council.js |  | 1 | 1 |
| createlife | dune_createlife.js | 1 |  |  |
| crossing | dune_crossing.js | 1 | 1 |  |
| crusade | dune_crusade.js |  |  | 1 |
| dig | dune_dig.js | 1 | 1 | 2 |
| dig_museum | dune_dig_museum.js | 1 |  |  |
| dig_rivals | dune_dig_rivals.js |  | 1 |  |
| distrans | dune_distrans.js | 1 |  |  |
| dry | dune_dry.js | 1 | 1 |  |
| enfeil | dune_enfeil.js | 3 |  |  |
| enfeil_case | dune_enfeil_case.js | 1 |  |  |
| errands | dune_errands.js | 1 | 1 |  |
| exodus | dune_exodus.js | 1 | 2 |  |
| fall | dune_fall.js | 1 | 1 |  |
| flm | dune_flm.js |  | 1 |  |
| fort | dune_fort.js | 1 |  |  |
| found | dune_found.js | 3 | 2 |  |
| freight | dune_freight.js | 3 | 2 |  |
| front | dune_front.js | 2 | 1 |  |
| giedi | dune_giedi.js | 1 |  |  |
| gold, eras | dune_eras.js | 1 |  |  |
| greatbattle | dune_greatbattle.js | 1 | 1 | 2 |
| handarms | dune_handarms.js |  | 1 |  |
| heighliner | dune_heighliner.js |  |  | 1 |
| heighliner, red | dune_heighliner.js |  | 1 |  |
| hlm | dune_hlm.js |  | 2 |  |
| homeworld | dune_homeworld.js | 1 | 1 |  |
| hop | dune_hop.js |  | 1 |  |
| houses | dune_houses.js |  |  | 1 |
| hunt | dune_hunt.js | 1 | 1 |  |
| industry | dune_industry.js | 4 | 5 |  |
| intrigue | dune_intrigue.js |  | 2 |  |
| ixian | dune_ixian.js | 2 | 4 |  |
| ixian_sources | dune_ixian_sources.js |  | 2 |  |
| jihad | dune_jihad.js |  |  | 1 |
| junction | dune_junction.js | 1 | 1 |  |
| kanly | dune_kanly.js |  | 2 | 1 |
| kill | dune_factions.js |  |  | 1 |
| ladder, yellow | dune_ladder.js | 1 |  |  |
| landorders | dune_landorders.js | 1 |  |  |
| lands | dune_lands.js | 2 | 2 |  |
| lands_land_ergs | dune_lands_land_ergs.js |  | 1 |  |
| latewar | dune_latewar.js |  | 1 | 1 |
| lct | dune_lct.js | 2 |  |  |
| leaders | dune_leaders.js |  | 3 | 2 |
| lift | dune_lift.js | 1 |  | 1 |
| line | dune_line.js | 1 | 1 |  |
| livery | dune_livery.js |  |  | 1 |
| lostsietch | dune_lostsietch.js | 1 |  |  |
| lwk | dune_lwk.js |  | 1 | 1 |
| missionaria | dune_missionaria.js | 1 |  |  |
| network | dune_network.js | 1 | 1 |  |
| network_after | dune_network_after.js | 2 | 3 |  |
| officers | dune_officers.js |  |  | 1 |
| ops | dune_ops.js | 2 | 3 |  |
| orders | dune_orders.js | 2 | 1 |  |
| outpost | dune_outpost.js | 1 | 2 |  |
| plans | dune_plans.js |  | 1 |  |
| poison | dune_poison.js |  | 1 | 1 |
| pot | dune_pot.js | 1 |  |  |
| presage | dune_presage.js | 1 |  |  |
| quarters | dune_quarters.js | 1 |  |  |
| quota | dune_quota.js |  | 1 | 1 |
| raid | dune_raid.js | 1 |  |  |
| raid_six | dune_raid_six.js |  | 1 |  |
| rally | dune_rally.js |  |  | 1 |
| rockline | dune_rockline.js | 1 |  |  |
| salusa | dune_salusa.js | 1 |  |  |
| salusafolk | dune_salusafolk.js | 1 | 4 |  |
| schools | dune_schools.js |  | 1 |  |
| sea, gold | dune_sea.js | 1 |  |  |
| sea, sea.pay.relic, aqua | dune_sea.js | 1 |  |  |
| siege | dune_siege.js | 1 | 2 |  |
| siege_hold | dune_siege_hold.js |  | 2 |  |
| siege_stake | dune_siege_stake.js | 2 |  |  |
| sietch | dune_sietch.js |  | 2 |  |
| sietchfarm | dune_sietchfarm.js | 1 |  |  |
| smugbase | dune_smugbase.js | 2 | 2 |  |
| smugglers | dune_smugglers.js |  | 6 | 1 |
| smugglers.deposit | dune_smugglers.js |  | 1 |  |
| smugglers.shuttle | dune_shuttle.js |  | 1 |  |
| sortie | dune_sortie.js | 1 |  |  |
| spr | dune_spr.js |  | 2 |  |
| standard | dune_standard.js | 1 |  |  |
| surplus | dune_surplus.js |  | 1 | 1 |
| tender | dune_tender.js | 1 | 1 |  |
| tleilax | dune_tleilax.js |  | 2 | 1 |
| trade | dune_trade.js | 1 | 2 |  |
| trail | dune_trail.js | 1 |  |  |
| trials | dune_trials.js | 1 |  |  |
| veteran | dune_veteran.js |  | 1 |  |
| villages | dune_villages.js |  | 1 | 2 |
| villages_escort | dune_villages_escort.js | 1 |  |  |
| villages_others | dune_villages_others.js |  | 1 | 1 |
| villages_raids | dune_villages_raids.js |  |  | 1 |
| voyages | dune_voyages.js |  | 1 |  |
| wages | dune_wages.js |  | 1 |  |
| war | dune_war.js |  | 1 | 4 |
| wikidesert | dune_wikidesert.js |  | 1 | 2 |
| wikipeople_kulon | dune_wikipeople_kulon.js |  | 1 |  |
| wikipeople_seeker | dune_wikipeople_seeker.js |  |  | 1 |
| wikipeople_suk | dune_wikipeople_suk.js |  | 2 |  |
| wikitools | dune_wikitools.js |  | 5 | 2 |
| xfer.challenge | dune_challenge.js |  | 1 | 1 |

## Merchant offers (solari per use)

A name in the cells is a price computed in the script.

| file | player earns | player pays |
|---|---|---|
| server_scripts/dune_camps.js |  | price list in the script |
| server_scripts/dune_domes.js |  | price list in the script |
| server_scripts/dune_factions.js | price.sell | Math.min(n, 64), price.buy, 16, ERA_OUTFIT_PRICE[s], 60, 64 + 56, 64, x[1], 64 caravan offers from 5 to 120 |
| server_scripts/dune_floaters.js |  | 64 + 16, 64 + 64 |
| server_scripts/dune_found.js |  | price list in the script |
| server_scripts/dune_found_houses.js |  | price list in the script |
| server_scripts/dune_groundcars.js |  | 64 |
| server_scripts/dune_scarab.js |  | 64 + 64 |
| server_scripts/dune_sled.js |  | 64 + 32 |
| server_scripts/dune_villages_town.js |  | price list in the script |
| server_scripts/dune_water_poison.js | WP.sale[f] |  |
| server_scripts/dune_wikidesert.js |  | 7 caravan offers from 8 to 60 |
| server_scripts/dune_wikismall.js |  | 1 caravan offers from 50 to 50 |
| data/dune_peuples/easy_npc/preset/humanoid/choam_factor.npc.snbt | 8, 2, 3 | 12, 10, 6, 20, 8, 48 |
| data/dune_peuples/easy_npc/preset/humanoid/water_seller.npc.snbt |  | 8, 20, 7, 10 |

## Quests

Rewards go to the common pot (`/dune_pot`). A solari task only looks at what the player holds
(`default_consume_items: false`): it takes nothing.

| chapter | own rewards (count, sum) | team rewards (count, sum) | shown in a task |
|---|---|---|---|
| c00h | 4 for 40 |  |  |
| c025 | 1 for 32 |  |  |
| c045 | 1 for 16 |  |  |
| c07 | 2 for 64 |  |  |
| c08 | 2 for 48 |  |  |
| c09 | 4 for 192 |  |  |
| c10 | 4 for 288 |  |  |
| c11 | 1 for 32 |  |  |
| cf_atreides | 20 for 728 | 1 for 96 |  |
| cf_bene_gesserit | 20 for 704 | 1 for 48 |  |
| cf_corrino | 18 for 680 | 1 for 96 |  |
| cf_fremen | 17 for 648 | 1 for 8 |  |
| cf_harkonnen | 19 for 696 | 1 for 96 |  |
| cf_smugglers | 23 for 912 | 1 for 112 | 64 |

## Loot tables

Booked as `chest.` and the table, once per chest. The last column is the mean number of solari of one opening.

| table | entries | mean |
|---|---|---|
| mods-src/dune-creatures/src/main/resources/data/dune_creatures/loot_table/entities/harkonnen_overseer.json | 3-6 x 1 rolls at 1/1 | 4.5 |
| dune/loot_table/chests/bks_citadel.json | 6-16 x 3-5 rolls at 5/13 | 16.9 |
| dune/loot_table/chests/bks_citadel_archive.json | 10-30 x 2-3 rolls at 4/9 | 22.2 |
| dune/loot_table/chests/bks_goygoa.json | 2-8 x 4-6 rolls at 3/18 | 4.2 |
| dune/loot_table/chests/bks_ix.json | 6-16 x 3-5 rolls at 3/13 | 10.2 |
| dune/loot_table/chests/bks_junction.json | 8-20 x 3-5 rolls at 5/13 | 21.5 |
| dune/loot_table/chests/bks_shuloch.json | 3-10 x 3-5 rolls at 5/17 | 7.6 |
| dune/loot_table/chests/buzzell.json | 1-5 x 3-5 rolls at 2/21 | 1.1 |
| dune/loot_table/chests/caladan.json | 3-12 x 4-7 rolls at 3/14 | 8.8 |
| dune/loot_table/chests/corrino.json | 10-30 x 3-5 rolls at 5/12 | 33.3 |
| dune/loot_table/chests/enfeil.json | 20-50 x 4-7 rolls at 4/12 | 64.2 |
| dune/loot_table/chests/giedi_usine.json | 5-20 x 4-7 rolls at 3/15 | 13.8 |
| dune/loot_table/chests/guilde.json | 6-18 x 4-7 rolls at 6/27 | 14.7 |
| dune/loot_table/chests/harkonnen.json | 5-20 x 4-7 rolls at 4/15 | 18.3 |
| dune/loot_table/chests/harkonnen_capitaine.json | 20-50 x 4-7 rolls at 4/12 | 64.2 |
| dune/loot_table/chests/harkonnen_epice.json | 10-30 x 4-7 rolls at 2/8 | 27.5 |
| dune/loot_table/chests/jacurutu.json | 4-14 x 4-6 rolls at 5/19 | 11.8 |
| dune/loot_table/chests/kaitain.json | 15-40 x 4-7 rolls at 5/12 | 63.0 |
| dune/loot_table/chests/no_ship.json | 3-10 x 4-6 rolls at 4/19 | 6.8 |
| dune/loot_table/chests/osc_ginaz.json | 5-14 x 3-5 rolls at 5/20 | 9.5 |
| dune/loot_table/chests/osc_wood.json | 4-12 x 3-5 rolls at 4/23 | 5.6 |
| dune/loot_table/chests/salusa.json | 15-40 x 4-7 rolls at 5/12 | 63.0 |
| dune/loot_table/chests/sietch.json | 3-12 x 4-7 rolls at 2/15 | 5.5 |
| dune/loot_table/chests/smugglers_hollow.json | 3-9 x 3-5 rolls at 4/23 | 4.2 |
| dune/loot_table/chests/station.json | 4-14 x 4-7 rolls at 2/25 | 4.0 |
| dune/loot_table/chests/tuek_desk.json | 10-24 x 2-3 rolls at 4/7 | 24.3 |
| dune/loot_table/chests/wallach.json | 15-40 x 4-7 rolls at 5/12 | 63.0 |
| dune/loot_table/chests/wpl_carrier.json | 1-4 x 2-4 rolls at 2/12 | 1.3 |
| dune/loot_table/chests/wpl_chamber.json | 4-10 x 3-5 rolls at 3/10 | 8.4 |
| dune/loot_table/chests/wpl_gammu.json | 2-6 x 2-4 rolls at 4/15 | 3.2 |
| dune/loot_table/chests/wpl_watch.json | 1-4 x 2-4 rolls at 2/12 | 1.3 |

## Recipes that use coins

| file | lines |
|---|---|
| dune_commerce.js | 5 |
