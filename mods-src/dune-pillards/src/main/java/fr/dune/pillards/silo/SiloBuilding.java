package fr.dune.pillards.silo;

import com.ldtteam.blockui.views.BOWindow;
import com.minecolonies.api.colony.IColony;
import com.minecolonies.api.colony.IColonyView;
import com.minecolonies.core.colony.buildings.AbstractBuilding;
import com.minecolonies.core.colony.buildings.views.AbstractBuildingView;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.world.entity.player.Player;

/** The building: placed, built and raised like any other of MineColonies. Its spice is in {@link SiloModule}. */
public class SiloBuilding extends AbstractBuilding {
    public SiloBuilding(IColony colony, BlockPos pos) {
        super(colony, pos);
    }

    @Override
    public String getSchematicName() {
        return "silo";
    }

    @Override
    public int getMaxBuildingLevel() {
        return SiloRules.MAX_LEVEL;
    }

    /** No new work while the lot is closed; repairing and taking down stay possible. */
    @Override
    public void requestUpgrade(Player player, BlockPos builder) {
        if (SiloBook.isOpen()) super.requestUpgrade(player, builder);
        else player.sendSystemMessage(Component.translatable("dune_pillards.silo.closed"));
    }

    public SiloModule spice() {
        return getModule(SiloSetup.SPICE);
    }

    public static class View extends AbstractBuildingView {
        public View(IColonyView colony, BlockPos pos) {
            super(colony, pos);
        }

        @Override
        public BOWindow getWindow() {
            return new SiloWindow(this);
        }
    }
}
