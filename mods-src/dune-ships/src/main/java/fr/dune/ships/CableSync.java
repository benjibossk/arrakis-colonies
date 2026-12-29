package fr.dune.ships;

import dev.ryanhcode.sable.sublevel.ServerSubLevel;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import net.minecraft.core.BlockPos;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.neoforged.neoforge.event.entity.player.PlayerEvent;
import net.neoforged.neoforge.event.tick.ServerTickEvent;
import net.neoforged.neoforge.network.PacketDistributor;
import org.joml.Vector3d;

/**
 * Tells the clients which carrier holds which load, so that they draw the cables. A message goes out when that changes
 * and when a player starts or stops being sent the carrier, never otherwise. A helm says every tick that it still holds
 * its load; as soon as it stops saying so (dropped, delivered, destroyed, unloaded) the cables are taken back.
 */
final class CableSync {
    /** Ticks without a word from the helm before the cables go. */
    private static final int SILENCE = 2;
    private static final Map<UUID, Link> LINKS = new HashMap<>();

    private CableSync() {
    }

    private static final class Link {
        private final UUID load;
        private final List<CableView.Ends> ends;
        private ServerSubLevel carrier;
        private final Set<UUID> told = new HashSet<>();
        private int silent;

        private Link(ServerSubLevel carrier, UUID load, List<CableView.Ends> ends) {
            this.carrier = carrier;
            this.load = load;
            this.ends = ends;
        }
    }

    static void holds(ServerSubLevel carrier, ServerSubLevel load, Cargo cargo) {
        Link link = LINKS.get(carrier.getUniqueId());
        if (link == null || !link.load.equals(load.getUniqueId())) {
            // the players of the link this one replaces are all told again, or told to forget it
            Link old = link;
            link = new Link(carrier, load.getUniqueId(), ends(carrier, load, cargo));
            LINKS.put(carrier.getUniqueId(), link);
            if (old != null) {
                forget(carrier.getLevel().getServer(), carrier.getUniqueId(), old.told);
            }
        }
        link.carrier = carrier;
        link.silent = 0;
    }

    private static List<CableView.Ends> ends(ServerSubLevel carrier, ServerSubLevel load, Cargo cargo) {
        List<CableGeometry.Point> hull = new ArrayList<>();
        Cargo.edge(carrier, true).long2IntEntrySet().forEach(column -> hull.add(new CableGeometry.Point(
                BlockPos.getX(column.getLongKey()) + 0.5, column.getIntValue(),
                BlockPos.getZ(column.getLongKey()) + 0.5)));
        List<CableGeometry.Point> own = new ArrayList<>();
        List<CableGeometry.Point> placed = new ArrayList<>();
        Cargo.edge(load, false).long2IntEntrySet().forEach(column -> {
            Vector3d top = new Vector3d(BlockPos.getX(column.getLongKey()) + 0.5, column.getIntValue() + 1,
                    BlockPos.getZ(column.getLongKey()) + 0.5);
            own.add(new CableGeometry.Point(top.x, top.y, top.z));
            Vector3d there = cargo.inCarrier(top);
            placed.add(new CableGeometry.Point(there.x, there.y, there.z));
        });
        List<CableView.Ends> ends = new ArrayList<>(4);
        for (CableGeometry.Tie tie : CableGeometry.ties(hull, placed)) {
            CableGeometry.Point under = hull.get(tie.hull());
            CableGeometry.Point top = placed.get(tie.load());
            // straight down from the column of the hull when it is over that place, not from its middle
            boolean over = Math.abs(under.x() - top.x()) <= 0.5 && Math.abs(under.z() - top.z()) <= 0.5;
            ends.add(new CableView.Ends(over ? new CableGeometry.Point(top.x(), under.y(), top.z()) : under,
                    own.get(tie.load())));
        }
        return ends;
    }

    static void tick(ServerTickEvent.Post event) {
        if (LINKS.isEmpty()) {
            return;
        }
        MinecraftServer server = event.getServer();
        Iterator<Map.Entry<UUID, Link>> links = LINKS.entrySet().iterator();
        while (links.hasNext()) {
            Map.Entry<UUID, Link> entry = links.next();
            Link link = entry.getValue();
            if (++link.silent > SILENCE || link.carrier.isRemoved()) {
                forget(server, entry.getKey(), link.told);
                links.remove();
                continue;
            }
            Collection<UUID> tracking = link.carrier.getTrackingPlayers();
            for (Iterator<UUID> told = link.told.iterator(); told.hasNext();) {
                UUID player = told.next();
                if (!tracking.contains(player)) {
                    send(server, player, new ShipNetwork.Cables(entry.getKey(), link.load, List.of()));
                    told.remove();
                }
            }
            for (UUID player : tracking) {
                if (!link.ends.isEmpty() && !link.told.contains(player)
                        && send(server, player, new ShipNetwork.Cables(entry.getKey(), link.load, link.ends))) {
                    link.told.add(player);
                }
            }
        }
    }

    private static void forget(MinecraftServer server, UUID carrier, Set<UUID> players) {
        for (UUID player : players) {
            send(server, player, new ShipNetwork.Cables(carrier, carrier, List.of()));
        }
    }

    private static boolean send(MinecraftServer server, UUID id, ShipNetwork.Cables cables) {
        ServerPlayer player = server.getPlayerList().getPlayer(id);
        if (player == null) {
            return false;
        }
        PacketDistributor.sendToPlayer(player, cables);
        return true;
    }

    /** A player who left knows nothing any more: they are told again when they come back. */
    static void left(PlayerEvent.PlayerLoggedOutEvent event) {
        LINKS.values().forEach(link -> link.told.remove(event.getEntity().getUUID()));
    }

    static void clear() {
        LINKS.clear();
    }
}
