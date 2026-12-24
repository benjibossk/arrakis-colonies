package fr.dune.vehicles;

import com.mojang.logging.LogUtils;
import java.lang.reflect.Method;
import java.util.function.Supplier;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.neoforged.fml.ModList;
import net.neoforged.neoforge.attachment.AttachmentType;
import org.slf4j.Logger;

/**
 * Optional link to dune_worms: driving on desert sand raises the driver's worm sign.
 * Done by reflection so the mod stays optional; any failure turns the hook off.
 */
final class WormHook {
    private static final Logger LOG = LogUtils.getLogger();
    private static boolean ready;
    private static boolean disabled;
    private static Supplier<?> wormSign;
    private static Method increment;
    private static Method isDesert;

    private WormHook() {
    }

    static void drive(ServerLevel level, ServerPlayer player, int amount) {
        if (disabled || amount <= 0) {
            return;
        }
        try {
            if (!ready && !init()) {
                return;
            }
            if (!(Boolean) isDesert.invoke(null, level, player.blockPosition())) {
                return;
            }
            @SuppressWarnings("unchecked")
            AttachmentType<Object> type = (AttachmentType<Object>) wormSign.get();
            increment.invoke(null, amount, player, player.getData(type));
        } catch (Throwable t) {
            disabled = true;
            LOG.warn("dune_worms hook disabled", t);
        }
    }

    private static boolean init() throws ReflectiveOperationException {
        if (!ModList.get().isLoaded("dune_worms")) {
            disabled = true;
            return false;
        }
        String root = "fr.dune.worms.";
        wormSign = (Supplier<?>) Class.forName(root + "capabilities.wormsign.ModAttachments")
                .getField("WORM_SIGN").get(null);
        for (Method method : Class.forName(root + "event.WormSignHandler").getDeclaredMethods()) {
            if (method.getName().equals("incrementWormSign") && method.getParameterCount() == 3) {
                method.setAccessible(true);
                increment = method;
            }
        }
        for (Method method : Class.forName(root + "helper.BiomeHelper").getDeclaredMethods()) {
            if (method.getName().equals("isDesertBiome") && method.getParameterCount() == 2) {
                method.setAccessible(true);
                isDesert = method;
            }
        }
        if (increment == null || isDesert == null) {
            disabled = true;
            LOG.warn("dune_worms hook disabled: methods not found");
            return false;
        }
        ready = true;
        return true;
    }
}
