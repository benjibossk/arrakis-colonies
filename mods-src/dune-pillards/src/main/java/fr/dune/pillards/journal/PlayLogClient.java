package fr.dune.pillards.journal;

import net.minecraft.client.Minecraft;
import net.neoforged.neoforge.client.event.ClientPlayerNetworkEvent;
import net.neoforged.neoforge.common.NeoForge;

/** The client side of the play log: the player's own name is never written, and joining somebody's server is noted. */
final class PlayLogClient {
    private PlayLogClient() {}

    static void start() {
        PlayLogMod.name(Minecraft.getInstance().getUser().getName());
        NeoForge.EVENT_BUS.addListener((ClientPlayerNetworkEvent.LoggingIn e) -> {
            PlayLogMod.name(e.getPlayer().getScoreboardName());
            if (!Minecraft.getInstance().hasSingleplayerServer()) PlayLogMod.note("joined a server");
        });
        NeoForge.EVENT_BUS.addListener((ClientPlayerNetworkEvent.LoggingOut e) -> {
            if (e.getPlayer() != null && !Minecraft.getInstance().hasSingleplayerServer()) PlayLogMod.note("left the server");
        });
    }
}
