package fr.dune.ships;

import java.util.ArrayList;
import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.player.Player;
import net.neoforged.neoforge.event.level.BlockDropsEvent;
import org.jetbrains.annotations.Nullable;

/**
 * What the sand hears of the machines, for the scripts of the pack (dune_noise.js), which decide when the worm comes:
 * a ship that lands or takes off, engines that run close to the ground, and drills at work in the spice.
 */
public final class Noise {
    public static final String LAND = "land";
    public static final String TAKEOFF = "takeoff";
    public static final String ENGINE = "engine";
    public static final String DRILL = "drill";

    /** Engines higher than this above the ground are not heard. */
    static final double LOW = 16;
    /** Without a script to read them, the oldest noises are forgotten. */
    private static final int KEPT = 256;

    private static final ResourceLocation SPICE = ResourceLocation.fromNamespaceAndPath("dunemm", "spice_sand");
    private static List<Heard> heard = new ArrayList<>();

    /** The pilot is null when nobody holds the controls, and for a drill. */
    public record Heard(String kind, ServerLevel level, double x, double y, double z, @Nullable ServerPlayer pilot) {
    }

    private Noise() {
    }

    static void add(String kind, ServerLevel level, double x, double y, double z, @Nullable ServerPlayer pilot) {
        if (heard.size() < KEPT) {
            heard.add(new Heard(kind, level, x, y, z, pilot));
        }
    }

    /** For the scripts: everything heard since the last call. */
    public static List<Heard> drain() {
        List<Heard> all = heard;
        heard = new ArrayList<>();
        return all;
    }

    /** Create drills and rock cutting wheels break blocks without a player, and say so with this event. */
    static void drops(BlockDropsEvent event) {
        if (!(event.getBreaker() instanceof Player) && SPICE.equals(BuiltInRegistries.BLOCK.getKey(event.getState().getBlock()))) {
            BlockPos pos = event.getPos();
            add(DRILL, event.getLevel(), pos.getX() + 0.5, pos.getY(), pos.getZ() + 0.5, null);
        }
    }

    static void clear() {
        heard = new ArrayList<>();
    }
}
