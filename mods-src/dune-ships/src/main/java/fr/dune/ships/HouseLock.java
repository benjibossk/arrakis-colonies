package fr.dune.ships;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import net.minecraft.world.entity.player.Player;
import org.jetbrains.annotations.Nullable;

/**
 * House each player has sworn to. The oath itself lives in the KubeJS scripts, which tell it here
 * (server_scripts/dune_styles.js). A player nobody told about has no House.
 */
public final class HouseLock {
    private static final Map<UUID, String> HOUSES = new ConcurrentHashMap<>();
    /** The player whose crafting grid is being looked up on this thread. */
    private static final ThreadLocal<Player> CRAFTER = new ThreadLocal<>();

    private HouseLock() {}

    /** Called by the scripts. An empty House is no oath. */
    public static void server(String player, String house) {
        if (house == null || house.isEmpty()) {
            HOUSES.remove(UUID.fromString(player));
        } else {
            HOUSES.put(UUID.fromString(player), house);
        }
    }

    static boolean sworn(Player player, String house) {
        return house.equals(HOUSES.get(player.getUUID()));
    }

    @Nullable
    static Player crafter() {
        return CRAFTER.get();
    }

    public static void crafting(Player player, Runnable lookup) {
        Player before = CRAFTER.get();
        CRAFTER.set(player);
        try {
            lookup.run();
        } finally {
            if (before == null) {
                CRAFTER.remove();
            } else {
                CRAFTER.set(before);
            }
        }
    }
}
