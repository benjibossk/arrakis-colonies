package fr.dune.ui.client;

import net.minecraft.client.Minecraft;

/** Opens the war table when the server sends it. */
public final class WarMapClient {
    private WarMapClient() {
    }

    public static void open(String json) {
        Minecraft.getInstance().setScreen(new WarMapScreen(new WarMapView(json)));
    }
}
