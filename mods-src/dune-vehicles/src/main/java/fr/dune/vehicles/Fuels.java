package fr.dune.vehicles;

import com.google.gson.Gson;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.packs.resources.ResourceManager;
import net.minecraft.server.packs.resources.SimpleJsonResourceReloadListener;
import net.minecraft.util.profiling.ProfilerFiller;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;

/**
 * What each fuel is worth and which engines take it, read on the server from data/<pack>/dune_fuels/*.json.
 * dune_vehicles and dune_ships ship the same file and the same reader; a datapack can replace it.
 */
public final class Fuels extends SimpleJsonResourceReloadListener {
    public record Fuel(int units, Set<String> classes, ResourceLocation empty) {
        public boolean accepts(String engine) {
            return classes.contains(engine);
        }

        /** Gives back the containers of {@code used} fuel items, if this fuel comes in one. */
        public void giveBack(Player player, int used) {
            if (empty == null || used <= 0 || player.hasInfiniteMaterials()) {
                return;
            }
            ItemStack back = new ItemStack(BuiltInRegistries.ITEM.get(empty), used);
            if (!player.getInventory().add(back)) {
                player.drop(back, false);
            }
        }
    }

    private static volatile Map<ResourceLocation, Fuel> table = Map.of();

    public Fuels() {
        super(new Gson(), "dune_fuels");
    }

    /** Null when the item is not a fuel (always on a client that joined a server). */
    public static Fuel of(ItemStack stack) {
        return stack.isEmpty() ? null : table.get(BuiltInRegistries.ITEM.getKey(stack.getItem()));
    }

    @Override
    protected void apply(Map<ResourceLocation, JsonElement> files, ResourceManager manager, ProfilerFiller profiler) {
        Map<ResourceLocation, Fuel> next = new HashMap<>();
        new TreeMap<>(files).values().forEach(file -> file.getAsJsonObject().getAsJsonArray("fuels").forEach(entry -> {
            JsonObject json = entry.getAsJsonObject();
            Set<String> classes = new HashSet<>();
            json.getAsJsonArray("classes").forEach(name -> classes.add(name.getAsString()));
            next.put(ResourceLocation.parse(json.get("item").getAsString()), new Fuel(json.get("units").getAsInt(), classes,
                    json.has("empty") ? ResourceLocation.parse(json.get("empty").getAsString()) : null));
        }));
        table = Map.copyOf(next);
    }
}
