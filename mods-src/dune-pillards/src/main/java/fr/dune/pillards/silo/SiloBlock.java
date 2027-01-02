package fr.dune.pillards.silo;

import com.minecolonies.api.blocks.AbstractBlockHut;
import com.minecolonies.api.colony.buildings.registry.BuildingEntry;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.player.Player;

/** The hut block of the spice silo. */
public class SiloBlock extends AbstractBlockHut<SiloBlock> {
    @Override
    public String getHutName() {
        return SiloSetup.HUT;
    }

    @Override
    public ResourceLocation getRegistryName() {
        return SiloSetup.id(SiloSetup.HUT);
    }

    @Override
    public BuildingEntry getBuildingEntry() {
        return SiloSetup.BUILDING.get();
    }

    /** Asked by the build tool, on the server, before the hut leaves the inventory: refused while the lot is closed. */
    @Override
    public boolean canPlaceAt(BlockPos pos, Player player) {
        if (SiloBook.isOpen()) return super.canPlaceAt(pos, player);
        player.sendSystemMessage(Component.translatable("dune_pillards.silo.closed"));
        return false;
    }
}
