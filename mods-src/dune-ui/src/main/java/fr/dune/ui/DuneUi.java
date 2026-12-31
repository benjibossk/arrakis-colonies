package fr.dune.ui;

import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerPlayer;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.entity.player.PlayerEvent;
import net.neoforged.neoforge.event.server.ServerStoppedEvent;

/** What the player sees of Arrakis Colonies that the game cannot draw by itself. */
@Mod(DuneUi.ID)
public final class DuneUi {
    public static final String ID = "dune_ui";

    public DuneUi(IEventBus mod) {
        mod.addListener(Clouds::register);
        mod.addListener(Oaths::register);
        mod.addListener(WarMap::register);
        NeoForge.EVENT_BUS.addListener((PlayerEvent.PlayerLoggedInEvent event) -> catchUp(event));
        NeoForge.EVENT_BUS.addListener((PlayerEvent.PlayerChangedDimensionEvent event) -> catchUp(event));
        NeoForge.EVENT_BUS.addListener((PlayerEvent.PlayerLoggedOutEvent event) ->
                Oaths.forget(event.getEntity().getUUID()));
        NeoForge.EVENT_BUS.addListener((ServerStoppedEvent event) -> {
            Clouds.clear();
            Oaths.clear();
        });
    }

    private static void catchUp(PlayerEvent event) {
        if (event.getEntity() instanceof ServerPlayer player) {
            Clouds.catchUp(player);
        }
    }

    public static ResourceLocation id(String path) {
        return ResourceLocation.fromNamespaceAndPath(ID, path);
    }
}
