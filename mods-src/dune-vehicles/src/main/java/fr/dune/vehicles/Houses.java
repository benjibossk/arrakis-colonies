package fr.dune.vehicles;

import java.lang.reflect.Method;
import net.minecraft.core.component.DataComponents;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.component.CustomData;
import net.minecraft.world.item.component.CustomModelData;
import net.neoforged.neoforge.common.util.FakePlayer;

/**
 * The House of a buggy, a look and nothing else. The recipe gives a marked item, whatever makes it: the mark is turned
 * into the House of the first player who takes it, once and for all. An item without the mark is left as it is.
 */
final class Houses {
    /** By number. Same order as HOUSES in tools/vehicles_mod_buggies.py. */
    static final String[] BUGGIES =
            {"atreides", "harkonnen", "corrino", "fremen", "bene_gesserit", "smugglers", "choam"};
    private static final String MARK = "NewBuggy";
    private static final Method SCRIPT_DATA = find();

    private Houses() {
    }

    static boolean unsettled(ItemStack stack) {
        CustomData data = stack.get(DataComponents.CUSTOM_DATA);
        return data != null && data.contains(MARK);
    }

    static void settle(ItemStack stack, Player player) {
        if (!(player instanceof ServerPlayer) || player instanceof FakePlayer || !unsettled(stack)) {
            return;
        }
        CustomData.update(DataComponents.CUSTOM_DATA, stack, tag -> tag.remove(MARK));
        int variant = number(scriptData(player).getString("faction"));
        if (variant > 0) {
            stack.set(DataComponents.CUSTOM_MODEL_DATA, new CustomModelData(variant));
        }
    }

    /** 0, the Atreides, for a player without a House. */
    static int number(String house) {
        for (int i = 0; i < BUGGIES.length; i++) {
            if (BUGGIES[i].equals(house)) {
                return i;
            }
        }
        return 0;
    }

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
}
