package fr.dune.pillards.silo;

import com.ldtteam.blockui.views.BOWindow;
import com.minecolonies.api.colony.buildings.modules.AbstractBuildingModuleView;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.chat.Component;

/** What the client knows of a silo. Shown on the main page of the hut, so it has no tab of its own. */
public class SiloModuleView extends AbstractBuildingModuleView {
    int stock;
    int capacity;
    boolean open;

    @Override
    public void deserialize(RegistryFriendlyByteBuf buf) {
        stock = buf.readVarInt();
        capacity = buf.readVarInt();
        open = buf.readBoolean();
    }

    @Override
    public boolean isPageVisible() {
        return false;
    }

    @Override
    public BOWindow getWindow() {
        return buildingView.getWindow();
    }

    @Override
    public Component getDesc() {
        return Component.translatable("com.dune_pillards.building.spicesilo");
    }
}
