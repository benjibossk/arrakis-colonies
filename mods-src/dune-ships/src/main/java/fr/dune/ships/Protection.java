package fr.dune.ships;

import java.lang.reflect.Method;
import net.minecraft.core.BlockPos;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import net.neoforged.fml.ModList;
import org.jetbrains.annotations.Nullable;

/**
 * Places where no ship may unfold. MineColonies and KubeJS are asked by name, so the mod loads without them.
 */
final class Protection {
    /** Half side of a spaceport pad and its edge: DV_HALF in dune_voyages.js. */
    private static final int PORT_HALF = 27 + 2;
    private static final String PORT = "dune_port_";

    @Nullable
    private static Object colonies;
    @Nullable
    private static Method colonyAt;
    @Nullable
    private static Method savedData;

    static {
        try {
            if (ModList.get().isLoaded("minecolonies")) {
                Class<?> manager = Class.forName("com.minecolonies.api.colony.IColonyManager");
                colonies = manager.getMethod("getInstance").invoke(null);
                colonyAt = manager.getMethod("getColonyByPosFromWorld", Level.class, BlockPos.class);
            }
        } catch (ReflectiveOperationException e) {
            DuneShips.LOGGER.error("MineColonies cannot be asked for its colonies", e);
        }
        try {
            if (ModList.get().isLoaded("kubejs")) {
                savedData = MinecraftServer.class.getMethod("kjs$getPersistentData");
            }
        } catch (ReflectiveOperationException e) {
            DuneShips.LOGGER.error("KubeJS cannot be asked for the spaceports", e);
        }
    }

    private Protection() {
    }

    static boolean inColony(ServerLevel level, BlockPos pos) {
        try {
            return colonyAt != null && colonyAt.invoke(colonies, level, pos) != null;
        } catch (ReflectiveOperationException e) {
            DuneShips.LOGGER.error("Colony lookup failed", e);
            return false;
        }
    }

    /** dune_voyages.js keeps one pad per planet: dune_port_KEY, with _x, _y and _z. */
    static boolean overSpaceport(ServerLevel level, BoundingBox box) {
        if (savedData == null) {
            return false;
        }
        String planet = level.dimension().location().getPath();
        try {
            CompoundTag data = (CompoundTag) savedData.invoke(level.getServer());
            for (String key : data.getAllKeys()) {
                if (!key.startsWith(PORT) || !data.contains(key + "_x")) {
                    continue;
                }
                int x = data.getInt(key + "_x");
                int z = data.getInt(key + "_z");
                // "giedi" stands for dune:giedi_prime
                if (planet.startsWith(key.substring(PORT.length()))
                        && box.intersects(x - PORT_HALF, z - PORT_HALF, x + PORT_HALF, z + PORT_HALF)) {
                    return true;
                }
            }
        } catch (ReflectiveOperationException e) {
            DuneShips.LOGGER.error("Spaceport lookup failed", e);
        }
        return false;
    }
}
