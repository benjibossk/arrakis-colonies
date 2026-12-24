package fr.dune.worms.client;

import fr.dune.worms.config.ClientConfig;
import fr.dune.worms.network.ShakePayload;
import java.util.ArrayList;
import java.util.List;
import net.minecraft.client.Minecraft;
import net.minecraft.util.Mth;

/** Camera shake. The strongest running shake wins; they do not add up. */
public final class ScreenShake {
    /** Degrees of camera movement for a shake of strength 1. */
    private static final float DEGREES = 3f;
    private static final List<Shake> RUNNING = new ArrayList<>();

    private ScreenShake() {
    }

    private static final class Shake {
        final ShakePayload data;
        int age;

        Shake(ShakePayload data) {
            this.data = data;
        }
    }

    public static void add(ShakePayload payload) {
        if (payload.ticks() > 0) RUNNING.add(new Shake(payload));
    }

    static void clear() {
        RUNNING.clear();
    }

    static void tick() {
        if (Minecraft.getInstance().isPaused()) return;
        RUNNING.removeIf(shake -> ++shake.age >= shake.data.ticks());
    }

    /** Amplitude in degrees at this instant. */
    static float amplitude(float partialTick) {
        float strongest = 0;
        for (Shake shake : RUNNING) {
            float progress = Mth.clamp((shake.age + partialTick) / shake.data.ticks(), 0, 1);
            float envelope = shake.data.swell() ? Mth.sin(progress * Mth.PI) : (1 - progress) * (1 - progress);
            strongest = Math.max(strongest, shake.data.strength() * envelope);
        }
        strongest = Math.min(strongest, 1.5f);
        return DEGREES * strongest * strongest * ClientConfig.SCREENSHAKE_STRENGTH.get().floatValue();
    }
}
