"""Generate the Arrakis dimension datapack (MC 1.21.1). Run: python gen_arrakis.py <out_dir>"""
import json, sys, os
out = sys.argv[1]; ns = "dune"
def w(p, d):
    f = os.path.join(out, "data", p); os.makedirs(os.path.dirname(f), exist_ok=True)
    json.dump(d, open(f, "w"), indent=2)
json.dump({"pack": {"pack_format": 48, "description": "Dune - Arrakis"}}, open(os.path.join(out, "pack.mcmeta"), "w"))
BIOMES = {  # name: (temperature, sky, fog, (temp, humidity, continentalness, erosion))
 "deep_desert": (2.0, 0xE8B070, 0xD9A066, (1.0, -1.0, 0.6, 0.0)),
 "erg":         (2.0, 0xEBC08A, 0xE0B080, (0.6, -0.6, 0.2, 0.2)),
 "shield_wall": (1.6, 0xD8B490, 0xC8A080, (0.6, -0.6, 0.9, -0.8)),
 "salt_flats":  (1.8, 0xF0E0C8, 0xF2E6D2, (0.6, -0.6, -0.3, 0.8)),
 "polar_cap":   (0.2, 0xC8C8D8, 0xD0D0E0, (-1.0, 0.0, 0.3, 0.3)),
}
ORES = ["minecraft:ore_coal_upper", "minecraft:ore_coal_lower", "minecraft:ore_iron_upper", "minecraft:ore_iron_middle", "minecraft:ore_iron_small",
  "minecraft:ore_copper", "minecraft:ore_gold", "minecraft:ore_gold_lower", "minecraft:ore_redstone", "minecraft:ore_redstone_lower",
  "minecraft:ore_lapis", "minecraft:ore_lapis_buried", "minecraft:ore_diamond", "minecraft:ore_diamond_buried", "minecraft:ore_diamond_large",
  "minecraft:ore_emerald", "minecraft:ore_tuff", "minecraft:ore_andesite_lower", "minecraft:ore_granite_lower", "minecraft:ore_diorite_lower"]
FEATURES = [[], [], ["minecraft:forest_rock"], [], [], [], ORES, [], [], [], []]
for b, (t, sky, fog, _) in BIOMES.items():
    w(f"{ns}/worldgen/biome/{b}.json", {"has_precipitation": b == "polar_cap", "temperature": t, "downfall": 0.0,
      "effects": {"sky_color": sky, "fog_color": fog, "water_color": 0x3F76E4, "water_fog_color": 0x050533,
                  "grass_color": 0xBFA060, "foliage_color": 0xAE9050},
      "spawners": {}, "spawn_costs": {}, "carvers": {"air": ["minecraft:cave", "minecraft:cave_extra_underground", "minecraft:canyon"]}, "features": FEATURES})
def rng(v, s=0.35): return [round(v - s, 2), round(v + s, 2)]
w(f"{ns}/dimension/arrakis.json", {"type": f"{ns}:arrakis", "generator": {"type": "minecraft:noise", "settings": f"{ns}:arrakis",
  "biome_source": {"type": "minecraft:multi_noise", "biomes": [{"biome": f"{ns}:{b}", "parameters": {
    "temperature": rng(p[0]), "humidity": rng(p[1]), "continentalness": rng(p[2]), "erosion": rng(p[3]),
    "weirdness": [-1, 1], "depth": 0, "offset": 0}} for b, (*_, p) in BIOMES.items()]}}})
w(f"{ns}/dimension_type/arrakis.json", {"ultrawarm": False, "natural": True, "piglin_safe": False, "respawn_anchor_works": False,
  "bed_works": True, "has_raids": False, "has_skylight": True, "has_ceiling": False, "coordinate_scale": 1.0,
  "ambient_light": 0.0, "logical_height": 384, "min_y": -64, "height": 384, "infiniburn": "#minecraft:infiniburn_overworld",
  "effects": "minecraft:overworld", "monster_spawn_light_level": 0, "monster_spawn_block_light_limit": 0})
def biome(*b): return {"type": "minecraft:biome", "biome_is": [f"{ns}:{x}" for x in b]}
def block(n): return {"type": "minecraft:block", "result_state": {"Name": n}}
floor = {"type": "minecraft:stone_depth", "offset": 0, "surface_type": "floor", "add_surface_depth": True, "secondary_depth_range": 0}
surface = {"type": "minecraft:sequence", "sequence": [
  {"type": "minecraft:condition", "if_true": {"type": "minecraft:vertical_gradient", "random_name": "bedrock", "true_at_and_below": {"above_bottom": 0}, "false_at_and_above": {"above_bottom": 5}}, "then_run": block("minecraft:bedrock")},
  {"type": "minecraft:condition", "if_true": biome("shield_wall"), "then_run": {"type": "minecraft:condition", "if_true": floor, "then_run": block("minecraft:smooth_red_sandstone")}},
  {"type": "minecraft:condition", "if_true": biome("salt_flats"), "then_run": {"type": "minecraft:condition", "if_true": floor, "then_run": block("minecraft:calcite")}},
  {"type": "minecraft:condition", "if_true": biome("polar_cap"), "then_run": {"type": "minecraft:condition", "if_true": floor, "then_run": block("minecraft:packed_ice")}},
  # affleurements rocheux : là où le bruit de surface est fort, la roche perce le sable
  {"type": "minecraft:condition", "if_true": biome("deep_desert", "erg"), "then_run": {"type": "minecraft:condition", "if_true": {"type": "minecraft:noise_threshold", "noise": "minecraft:surface", "min_threshold": 0.55, "max_threshold": 9}, "then_run":
    {"type": "minecraft:condition", "if_true": floor, "then_run": {"type": "minecraft:sequence", "sequence": [
      {"type": "minecraft:condition", "if_true": {"type": "minecraft:noise_threshold", "noise": "minecraft:gravel", "min_threshold": 0.0, "max_threshold": 9}, "then_run": block("minecraft:terracotta")},
      block("minecraft:smooth_sandstone")]}}}},
  # montagnes rocheuses : falaises en pierre (minerais visibles), sommets en strates de terre cuite
  {"type": "minecraft:condition", "if_true": {"type": "minecraft:not", "invert": biome("polar_cap", "salt_flats")}, "then_run": {"type": "minecraft:sequence", "sequence": [
    {"type": "minecraft:condition", "if_true": {"type": "minecraft:steep"}, "then_run": {"type": "minecraft:condition", "if_true": {"type": "minecraft:y_above", "anchor": {"absolute": 78}, "surface_depth_multiplier": 0, "add_stone_depth": False}, "then_run": block("minecraft:stone")}},
    {"type": "minecraft:condition", "if_true": {"type": "minecraft:y_above", "anchor": {"absolute": 100}, "surface_depth_multiplier": 1, "add_stone_depth": True}, "then_run": {"type": "minecraft:bandlands"}}]}},
  # sable en surface (épaisseur variable), puis grès, puis pierre / deepslate (default_block)
  {"type": "minecraft:condition", "if_true": {"type": "minecraft:stone_depth", "offset": 4, "surface_type": "floor", "add_surface_depth": True, "secondary_depth_range": 4}, "then_run": block("minecraft:sand")},
  {"type": "minecraft:condition", "if_true": {"type": "minecraft:stone_depth", "offset": 10, "surface_type": "floor", "add_surface_depth": True, "secondary_depth_range": 6}, "then_run": block("minecraft:sandstone")},
  {"type": "minecraft:condition", "if_true": {"type": "minecraft:vertical_gradient", "random_name": "deepslate", "true_at_and_below": {"absolute": 0}, "false_at_and_above": {"absolute": 8}}, "then_run": block("minecraft:deepslate")},
]}
z = 0.0
w(f"{ns}/worldgen/noise_settings/arrakis.json", {"sea_level": -64, "disable_mob_generation": False, "aquifers_enabled": False,
  "ore_veins_enabled": False, "legacy_random_source": False, "default_block": {"Name": "minecraft:stone"},
  "default_fluid": {"Name": "minecraft:air"}, "spawn_target": [],
  "noise": {"min_y": -64, "height": 384, "size_horizontal": 1, "size_vertical": 2},
  "noise_router": {"barrier": z, "fluid_level_floodedness": z, "fluid_level_spread": z, "lava": z,
    "temperature": {"type": "minecraft:shifted_noise", "noise": "minecraft:temperature", "xz_scale": 0.25, "y_scale": 0, "shift_x": "minecraft:shift_x", "shift_y": 0, "shift_z": "minecraft:shift_z"},
    "vegetation": {"type": "minecraft:shifted_noise", "noise": "minecraft:vegetation", "xz_scale": 0.25, "y_scale": 0, "shift_x": "minecraft:shift_x", "shift_y": 0, "shift_z": "minecraft:shift_z"},
    "continents": "minecraft:overworld/continents", "erosion": "minecraft:overworld/erosion", "depth": "minecraft:overworld/depth", "ridges": "minecraft:overworld/ridges",
    "initial_density_without_jaggedness": z,
    "final_density": {"type": "minecraft:interpolated", "argument": {"type": "minecraft:add",
      "argument1": {"type": "minecraft:y_clamped_gradient", "from_y": 40, "to_y": 140, "from_value": 1.2, "to_value": -1.2},
      "argument2": {"type": "minecraft:add", "argument1": "minecraft:overworld/base_3d_noise",
        "argument2": {"type": "minecraft:add", "argument1": {"type": "minecraft:mul", "argument1": 0.6, "argument2": "minecraft:overworld/ridges"},
          # pseudo-montagnes : massifs rocheux épars (bruit 2D seuillé)
          "argument2": {"type": "minecraft:mul", "argument1": 3.0, "argument2": {"type": "minecraft:max", "argument1": 0.0, "argument2": {"type": "minecraft:add", "argument1": -0.35,
            "argument2": {"type": "minecraft:noise", "noise": "minecraft:ridge", "xz_scale": 0.7, "y_scale": 0.0}}}}}}}},
    "vein_toggle": z, "vein_ridged": z, "vein_gap": z},
  "surface_rule": surface})
print("ok", out)
