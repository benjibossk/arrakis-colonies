package fr.dune.pillards.silo;

import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.Level;
import net.neoforged.fml.ModList;

/**
 * The door to the silos for the scripts (kubejs/server_scripts/dune_silo.js) and for the lots to come: the price of the
 * day, the imperial inspection, the raids. Server thread only. It names no MineColonies class, so a script can always
 * load it.
 */
public final class SiloBook {
    private static volatile boolean open;

    private SiloBook() {}

    private static boolean ready() {
        return ModList.get().isLoaded("minecolonies");
    }

    /** False until the script says otherwise: no silo can be placed, raised or filled. Taking spice out always works. */
    public static boolean isOpen() {
        return open;
    }

    public static void setOpen(boolean now) {
        boolean changed = open != now;
        open = now;
        if (changed && ready()) SiloAccess.refresh();
    }

    /** Where the silos of a colony stand. */
    public static List<BlockPos> silos(Level level, int colonyId) {
        return ready() ? SiloAccess.silos(level, colonyId) : List.of();
    }

    /** Spice held by the silo whose hut is there; -1 when there is none. */
    public static int stock(Level level, BlockPos pos) {
        SiloModule silo = ready() ? SiloAccess.at(level, pos) : null;
        return silo == null ? -1 : silo.stock();
    }

    /** Spice it can hold at its level; 0 when it is not built, -1 when there is none. */
    public static int capacity(Level level, BlockPos pos) {
        SiloModule silo = ready() ? SiloAccess.at(level, pos) : null;
        return silo == null ? -1 : silo.capacity();
    }

    /**
     * Adds spice, or takes some when delta is below zero. Returns what was really applied, with its sign: never above
     * the capacity, never below zero. The caller gives or takes exactly that much on its side.
     */
    public static int change(Level level, BlockPos pos, int delta) {
        SiloModule silo = ready() ? SiloAccess.at(level, pos) : null;
        return silo == null ? 0 : silo.change(delta);
    }

    /** All the spice in the silos of a colony. */
    public static int total(Level level, int colonyId) {
        int sum = 0;
        for (BlockPos pos : silos(level, colonyId)) sum += Math.max(0, stock(level, pos));
        return sum;
    }
}
