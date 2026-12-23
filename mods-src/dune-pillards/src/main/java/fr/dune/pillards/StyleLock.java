package fr.dune.pillards;

import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;

import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Who may build which style. A player bound by an oath builds only in the styles of their own House. From the styles that belong to
 * no House (those of MineColonies) they still get the roads, walls and decorations, which the styles of the Houses do not have.
 * The city of Emperor Paul is open to every House, once earned. dune_styles.js tells the House of each player here,
 * on the server and on the client; /dune_style gives the tag of the earned style (dune_colonies.js).
 */
public final class StyleLock {
    /** Name of the style pack -> tag of the players who may build it, whatever their House. */
    private static final Map<String, String> EARNED = Map.of("House Atreides - Emperor Paul", "dune_muaddib");
    /** Start of the name of the style pack -> House. */
    private static final Map<String, String> HOUSES = Map.of("House Atreides - ", "atreides", "House Harkonnen - ", "harkonnen",
        "House Corrino - ", "corrino", "Bene Gesserit - ", "bene_gesserit", "Smugglers - ", "smugglers", "Fremen - ", "fremen");

    /** Top folders of a style that hold no hut. */
    private static final Set<String> OPEN = Set.of("decorations", "infrastructure", "walls");

    private static final Map<UUID, String> SWORN = new ConcurrentHashMap<>();
    private static volatile String clientHouse = "";

    private StyleLock() {}

    /** House of a style, or null for a style that belongs to none. */
    public static String houseOf(String pack) {
        for (Map.Entry<String, String> e : HOUSES.entrySet()) if (pack.startsWith(e.getKey())) return e.getValue();
        return null;
    }

    private static boolean foreign(String pack, String house) {
        String owner = EARNED.containsKey(pack) ? null : houseOf(pack);
        return owner != null && !house.isEmpty() && !owner.equals(house);
    }

    /** A message without a path sets the style of a colony or of a hut. */
    private static boolean open(String path) {
        if (path == null) return false;
        for (String folder : path.replace('\\', '/').split("/")) if (OPEN.contains(folder)) return true;
        return false;
    }

    /** Called by server_scripts/dune_styles.js. */
    public static void server(String player, String house) { SWORN.put(UUID.fromString(player), house); }

    /** Called by client_scripts/dune_styles.js. */
    public static void client(String house) { clientHouse = house == null ? "" : house; }

    /** The list of styles hides those of the other Houses. A locked style of the end of the game stays in sight: it is a goal. */
    public static boolean shown(Object pack) {
        try {
            return !foreign(String.valueOf(pack.getClass().getMethod("getName").invoke(pack)), clientHouse);
        } catch (ReflectiveOperationException e) {
            return true;
        }
    }

    public static boolean refuses(Object message, ServerPlayer player) {
        if (player == null || player.isCreative()) return false;
        String house = SWORN.getOrDefault(player.getUUID(), ""), pack = null, path = null;
        for (Field f : message.getClass().getDeclaredFields()) {
            if (f.getType() != String.class || Modifier.isStatic(f.getModifiers())) continue;
            try {
                f.setAccessible(true);
                switch (f.getName()) {
                    case "structurePackId", "structurePack", "packName", "pack" -> pack = (String) f.get(message);
                    case "blueprintPath", "pathName", "path" -> path = (String) f.get(message);
                    default -> { }
                }
            } catch (ReflectiveOperationException | RuntimeException e) {
                com.mojang.logging.LogUtils.getLogger().warn("Style lock cannot read {}", f, e);
            }
        }
        if (pack == null) return false;
        String tag = EARNED.get(pack), why = null;
        if (tag != null) why = player.getTags().contains(tag) ? null : "dune.style.locked";
        else if (foreign(pack, house)) why = "dune.style.other_house";
        else if (!house.isEmpty() && houseOf(pack) == null && !open(path)) why = "dune.style.no_house";
        if (why == null) return false;
        player.sendSystemMessage(Component.translatable(why).withStyle(ChatFormatting.RED));
        return true;
    }
}
