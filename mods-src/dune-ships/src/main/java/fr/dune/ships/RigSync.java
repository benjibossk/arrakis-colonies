package fr.dune.ships;

import dev.ryanhcode.sable.sublevel.ServerSubLevel;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.neoforged.neoforge.event.entity.player.PlayerEvent;
import net.neoforged.neoforge.event.tick.ServerTickEvent;
import net.neoforged.neoforge.network.PacketDistributor;

/**
 * Tells the clients in which position the moving parts of a ship are wanted: blades, balloons. A message goes out when
 * that changes and when a player starts being sent the ship, never otherwise; the clients work out the movement.
 */
final class RigSync {
    /** Ticks without a word from the helm before the parts are forgotten. */
    private static final int SILENCE = 2;
    /** Players who come or go are looked for this often. */
    private static final int LOOK = 5;
    private static final Map<UUID, Rig> RIGS = new HashMap<>();
    private static int clock;

    private RigSync() {
    }

    private static final class Rig {
        private ServerSubLevel craft;
        private ShipNetwork.Rig now;
        private boolean changed = true;
        private final Set<UUID> told = new HashSet<>();
        private int silent;
    }

    static void says(ServerSubLevel craft, ResourceLocation ship, BlockPos helm, Direction front, int wings, int effort,
                     boolean lifted) {
        Rig rig = RIGS.computeIfAbsent(craft.getUniqueId(), id -> new Rig());
        rig.craft = craft;
        rig.silent = 0;
        ShipNetwork.Rig was = rig.now;
        if (was == null || was.wings() != wings || was.effort() != effort || was.lifted() != lifted
                || !was.helm().equals(helm) || was.front() != front || !was.ship().equals(ship)) {
            rig.now = new ShipNetwork.Rig(craft.getUniqueId(), ship, helm.immutable(), front, (byte) wings, (byte) effort, lifted);
            rig.changed = true;
        }
    }

    static void tick(ServerTickEvent.Post event) {
        if (RIGS.isEmpty()) {
            return;
        }
        boolean look = ++clock % LOOK == 0;
        MinecraftServer server = event.getServer();
        for (Iterator<Rig> rigs = RIGS.values().iterator(); rigs.hasNext();) {
            Rig rig = rigs.next();
            if (++rig.silent > SILENCE || rig.craft.isRemoved()) {
                rig.told.forEach(player -> send(server, player, rig.now.gone()));
                rigs.remove();
                continue;
            }
            if (!rig.changed && !look) {
                continue;
            }
            Collection<UUID> tracking = rig.craft.getTrackingPlayers();
            for (Iterator<UUID> told = rig.told.iterator(); told.hasNext();) {
                UUID player = told.next();
                if (!tracking.contains(player)) {
                    send(server, player, rig.now.gone());
                    told.remove();
                }
            }
            for (UUID player : tracking) {
                if ((rig.changed || !rig.told.contains(player)) && send(server, player, rig.now)) {
                    rig.told.add(player);
                }
            }
            rig.changed = false;
        }
    }

    private static boolean send(MinecraftServer server, UUID id, ShipNetwork.Rig rig) {
        ServerPlayer player = server.getPlayerList().getPlayer(id);
        if (player == null) {
            return false;
        }
        PacketDistributor.sendToPlayer(player, rig);
        return true;
    }

    /** A player who left knows nothing any more: they are told again when they come back. */
    static void left(PlayerEvent.PlayerLoggedOutEvent event) {
        RIGS.values().forEach(rig -> rig.told.remove(event.getEntity().getUUID()));
    }

    static void clear() {
        RIGS.clear();
    }
}
