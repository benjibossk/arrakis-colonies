package fr.dune.pillards;

import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;

import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.util.Map;

/** Building styles that stay closed until the player has earned them. The tag is given by /dune_style (dune_colonies.js). */
public final class StyleLock {
    /** Name of the style pack -> tag of the players who may build it. */
    private static final Map<String, String> LOCKED = Map.of("House Atreides - Emperor Paul", "dune_muaddib");

    private StyleLock() {}

    public static boolean refuses(Object message, ServerPlayer player) {
        if (player == null || player.isCreative()) return false;
        for (Field f : message.getClass().getDeclaredFields()) {
            if (f.getType() != String.class || Modifier.isStatic(f.getModifiers())) continue;
            try {
                f.setAccessible(true);
                String tag = LOCKED.get(String.valueOf(f.get(message)));
                if (tag == null || player.getTags().contains(tag)) continue;
                player.sendSystemMessage(Component.translatable("dune.style.locked").withStyle(ChatFormatting.RED));
                return true;
            } catch (ReflectiveOperationException | RuntimeException e) {
                com.mojang.logging.LogUtils.getLogger().warn("Style lock cannot read {}", f, e);
            }
        }
        return false;
    }
}
