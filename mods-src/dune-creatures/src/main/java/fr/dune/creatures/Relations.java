package fr.dune.creatures;

import fr.dune.creatures.Troop.House;
import java.lang.reflect.Method;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.world.entity.player.Player;

/** Who attacks whom. The oath and the reputation of a player are written by the scripts of the pack. */
final class Relations {
    private Relations() {
    }

    private static final Method SCRIPT_DATA = find();

    private static Method find() {
        try {
            return Player.class.getMethod("kjs$getPersistentData");
        } catch (NoSuchMethodException e) {
            return null; // KubeJS is not installed
        }
    }

    /** KubeJS keeps the data of a player in its own tag, not in the one of NeoForge. */
    private static CompoundTag scriptData(Player player) {
        try {
            return SCRIPT_DATA == null ? player.getPersistentData() : (CompoundTag) SCRIPT_DATA.invoke(player);
        } catch (ReflectiveOperationException e) {
            return player.getPersistentData();
        }
    }

    static boolean hostile(House house, Player player) {
        CompoundTag data = scriptData(player);
        String oath = data.getString("faction");
        return switch (house) {
            case HARKONNEN -> !oath.equals("harkonnen") && !oath.equals("corrino") && data.getInt("rep_harkonnen") < 25;
            case BRIGANDS -> !oath.equals("smugglers");
            case FREMEN -> {
                int rep = data.getInt("rep_fremen");
                yield rep <= -10 || rep < 25 && (oath.equals("harkonnen") || oath.equals("corrino"));
            }
            case CORRINO -> !oath.equals("corrino") && data.getInt("rep_corrino") <= -25;
            case ATREIDES -> !oath.equals("atreides") && data.getInt("rep_atreides") <= -25;
            case SMUGGLERS -> !oath.equals("smugglers") && data.getInt("rep_smugglers") <= -25;
        };
    }

    static boolean enemies(House a, House b) {
        if (a == b) {
            return false;
        }
        if (a == House.BRIGANDS || b == House.BRIGANDS) {
            return true;
        }
        boolean throneA = a == House.HARKONNEN || a == House.CORRINO;
        boolean throneB = b == House.HARKONNEN || b == House.CORRINO;
        if (a == House.FREMEN || b == House.FREMEN) {
            return a != House.ATREIDES && b != House.ATREIDES && a != House.SMUGGLERS && b != House.SMUGGLERS;
        }
        // Atreides and smugglers fight the Harkonnen and the Emperor, not each other
        return throneA != throneB;
    }
}
