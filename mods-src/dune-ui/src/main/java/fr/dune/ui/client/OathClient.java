package fr.dune.ui.client;

import fr.dune.ui.House;
import fr.dune.ui.Oaths;
import net.minecraft.Util;
import net.minecraft.client.Minecraft;
import org.jetbrains.annotations.Nullable;

/** What the server last said about the oath. The screen follows it. */
public final class OathClient {
    private static final long LONGEST_TRIP = 120_000;

    private static int phase = Oaths.NOTHING;
    @Nullable
    private static House house;
    private static long since;

    private OathClient() {
    }

    public static void set(int newPhase, String key) {
        phase = newPhase;
        house = House.of(key);
        since = Util.getMillis();
        if (phase == Oaths.LEAVING && house == null) {
            phase = Oaths.NOTHING;
        }
    }

    static int phase() {
        if (phase == Oaths.LEAVING && Util.getMillis() - since > LONGEST_TRIP) {
            phase = Oaths.NOTHING;
        }
        return phase;
    }

    @Nullable
    static House house() {
        return house;
    }

    static void hide() {
        phase = Oaths.NOTHING;
    }

    static void tick(Minecraft minecraft) {
        if (minecraft.player == null) {
            phase = Oaths.NOTHING;
        } else if (minecraft.screen == null && minecraft.player.isAlive() && phase() != Oaths.NOTHING) {
            minecraft.setScreen(new OathScreen());
        }
    }
}
