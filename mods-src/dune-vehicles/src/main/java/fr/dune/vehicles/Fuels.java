package fr.dune.vehicles;

import com.google.gson.Gson;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.packs.resources.ResourceManager;
import net.minecraft.server.packs.resources.SimpleJsonResourceReloadListener;
import net.minecraft.tags.TagKey;
import net.minecraft.util.profiling.ProfilerFiller;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import org.slf4j.LoggerFactory;

/**
 * What each fuel is worth and which engines take it, read on the server from data/<pack>/dune_fuels/*.json.
 * dune_vehicles and dune_ships ship the same file and the same reader; a datapack can replace it.
 */
public final class Fuels extends SimpleJsonResourceReloadListener {
    /** {@code empty} is the container left behind: the crafting remainder of the item, or null. */
    public record Fuel(int units, Set<String> classes, Item empty) {
        public boolean accepts(String engine) {
            return classes.contains(engine);
        }

        /** Gives back the containers of {@code used} fuel items, if this fuel comes in one. */
        public void giveBack(Player player, int used) {
            if (empty == null || used <= 0 || player.hasInfiniteMaterials()) {
                return;
            }
            ItemStack back = new ItemStack(empty, used);
            if (!player.getInventory().add(back)) {
                player.drop(back, false);
            }
        }
    }

    /** One line of the table: an item id, or an item tag so that a datapack can add fuels without any code. */
    private record Line(ResourceLocation item, TagKey<Item> tag, int units, Set<String> classes) {
    }

    private static volatile List<Line> table = List.of();

    public Fuels() {
        super(new Gson(), "dune_fuels");
    }

    /** Null when the item is not a fuel (always on a client that joined a server). A line naming the item wins over
     * the tags, which are read at each call: they are bound after this table is loaded. */
    public static Fuel of(ItemStack stack) {
        if (stack.isEmpty()) {
            return null;
        }
        ResourceLocation id = BuiltInRegistries.ITEM.getKey(stack.getItem());
        Line found = null;
        for (Line line : table) {
            if (id.equals(line.item())) {
                found = line;
                break;
            }
            if (found == null && line.tag() != null && stack.is(line.tag())) {
                found = line;
            }
        }
        if (found == null) {
            return null;
        }
        Item empty = stack.hasCraftingRemainingItem() ? stack.getCraftingRemainingItem().getItem() : null;
        return new Fuel(found.units(), found.classes(), empty);
    }

    @Override
    protected void apply(Map<ResourceLocation, JsonElement> files, ResourceManager manager, ProfilerFiller profiler) {
        List<Line> next = new ArrayList<>();
        new TreeMap<>(files).forEach((id, file) -> {
            try {
                next.addAll(read(file));
            } catch (RuntimeException e) {
                // one badly written datapack must not stop the whole reload
                LoggerFactory.getLogger("Dune Fuels").error("Fuel file {} is skipped", id, e);
            }
        });
        table = List.copyOf(next);
    }

    private static List<Line> read(JsonElement file) {
        List<Line> lines = new ArrayList<>();
        file.getAsJsonObject().getAsJsonArray("fuels").forEach(entry -> {
            JsonObject json = entry.getAsJsonObject();
            Set<String> classes = new HashSet<>();
            json.getAsJsonArray("classes").forEach(name -> classes.add(name.getAsString()));
            lines.add(new Line(json.has("item") ? ResourceLocation.parse(json.get("item").getAsString()) : null,
                    json.has("tag") ? TagKey.create(Registries.ITEM,
                            ResourceLocation.parse(json.get("tag").getAsString())) : null,
                    json.get("units").getAsInt(), classes));
        });
        return lines;
    }
}
