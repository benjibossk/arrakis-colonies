package fr.dune.pillards.silo;

import com.minecolonies.api.colony.IColony;
import com.minecolonies.api.colony.IColonyManager;
import com.minecolonies.api.colony.buildings.IBuilding;
import java.util.ArrayList;
import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.Level;

/** The MineColonies half of {@link SiloBook}. */
final class SiloAccess {
    private SiloAccess() {}

    static SiloModule at(Level level, BlockPos pos) {
        IBuilding building = IColonyManager.getInstance().getBuilding(level, pos);
        return building instanceof SiloBuilding silo ? silo.spice() : null;
    }

    static List<BlockPos> silos(Level level, int colonyId) {
        List<BlockPos> out = new ArrayList<>();
        IColony colony = IColonyManager.getInstance().getColonyByWorld(colonyId, level);
        if (colony == null) return out;
        for (IBuilding building : colony.getServerBuildingManager().getBuildings().values()) {
            if (building instanceof SiloBuilding) out.add(building.getPosition());
        }
        return out;
    }

    /** The open screens learn at once that the lot changed. */
    static void refresh() {
        for (IColony colony : IColonyManager.getInstance().getAllColonies()) {
            for (IBuilding building : colony.getServerBuildingManager().getBuildings().values()) {
                if (building instanceof SiloBuilding silo) silo.spice().markDirty();
            }
        }
    }
}
