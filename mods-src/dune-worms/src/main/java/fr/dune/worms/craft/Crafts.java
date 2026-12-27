package fr.dune.worms.craft;

import fr.dune.worms.DuneWorms;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.player.Player;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.ModList;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.neoforge.event.server.ServerStoppedEvent;
import net.neoforged.neoforge.event.tick.ServerTickEvent;

/**
 * The crafts players build with Create Aeronautics, for the worm sign. Their blocks and seats stay at fixed coordinates
 * far away while the craft moves, so the position of the seat says nothing: the craft itself is asked.
 * Sable is optional: everything that names it is in {@link SableCrafts}, never loaded without it.
 */
@EventBusSubscriber(modid = DuneWorms.MODID)
public final class Crafts {
    /** Id of these crafts in the vehicle list of the config. */
    public static final String CONFIG_ID = "sable:sub_level";
    /** Ticks a craft is still followed after its last passenger has left. */
    private static final int KEPT = 100;

    private static final boolean SABLE = ModList.get().isLoaded("sable");
    private static final Map<UUID, Craft> CRAFTS = new LinkedHashMap<>();
    private static final Map<UUID, Integer> BOARDED = new HashMap<>();
    /** Player to the craft last stood on. */
    private static final Map<UUID, Deck> DECKS = new HashMap<>();

    private record Deck(UUID craft, int tick) {
    }

    /** What a player is doing on a craft, for the worm sign. */
    public enum Ride { NONE, STILL, ROLLING, FLYING }

    private Crafts() {
    }

    /** Once per second, and only the crafts somebody is on or has just left. */
    @SubscribeEvent
    public static void onServerTick(ServerTickEvent.Post event) {
        int now = event.getServer().getTickCount();
        if (!SABLE || now % 20 != 10) return;
        Map<UUID, List<ServerPlayer>> aboard = new HashMap<>();
        for (ServerPlayer player : event.getServer().getPlayerList().getPlayers()) {
            if (!player.isAlive() || player.isSpectator()) continue;
            UUID id = craftOf(player);
            if (id == null) continue;
            List<ServerPlayer> riders = aboard.computeIfAbsent(id, k -> new ArrayList<>());
            riders.add(player.isPassenger() ? 0 : riders.size(), player);
            BOARDED.put(id, now);
        }
        for (Iterator<Map.Entry<UUID, Integer>> it = BOARDED.entrySet().iterator(); it.hasNext(); ) {
            Map.Entry<UUID, Integer> entry = it.next();
            UUID id = entry.getKey();
            Craft craft = now - entry.getValue() > KEPT ? null
                    : SableCrafts.look(id, CRAFTS.get(id), aboard.getOrDefault(id, List.of()));
            if (craft == null) {
                CRAFTS.remove(id);
                it.remove();
            } else {
                CRAFTS.put(id, craft);
            }
        }
    }

    @SubscribeEvent
    public static void onServerStopped(ServerStoppedEvent event) {
        CRAFTS.clear();
        DECKS.clear();
        BOARDED.clear();
    }

    /** For the scripts: every craft with somebody aboard, or just left. Ships of the pack are not in it. */
    public static List<Craft> list() {
        return CRAFTS.values().stream().filter(craft -> !craft.house()).toList();
    }

    /** The craft this player is on, or has jumped from less than a second ago. */
    private static UUID craftOf(Player player) {
        if (!SABLE || player.getServer() == null) return null;
        int now = player.getServer().getTickCount();
        UUID id = SableCrafts.craftOf(player);
        if (id != null) {
            DECKS.put(player.getUUID(), new Deck(id, now));
            return id;
        }
        Deck last = DECKS.get(player.getUUID());
        if (last == null) return null;
        if (CraftRules.stillAboard(player.isPassenger(), now - last.tick())) return last.craft();
        DECKS.remove(player.getUUID());
        return null;
    }

    /** For the scripts: is this player on such a craft, seated or standing? */
    public static boolean aboard(Player player) {
        return craftOf(player) != null;
    }

    public static boolean ownNoise(Ride ride, Player player) {
        return CraftRules.ownNoise(ride != Ride.NONE, ride == Ride.FLYING, player.isPassenger());
    }

    /** A craft not looked at yet counts as flying: silent for a second at most. */
    public static Ride ride(Player player) {
        UUID id = craftOf(player);
        if (id == null) return Ride.NONE;
        Craft craft = CRAFTS.get(id);
        if (craft == null || craft.flying()) return Ride.FLYING;
        return CraftRules.rolling(craft.house(), craft.sand(), craft.height(), SableCrafts.speed(player)) ? Ride.ROLLING : Ride.STILL;
    }
}
