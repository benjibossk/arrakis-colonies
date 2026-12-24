package fr.dune.pillards;

import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.client.event.InputEvent;
import net.neoforged.neoforge.common.NeoForge;
import org.lwjgl.glfw.GLFW;

/**
 * Gamepad: a controller mod presses a key mapping without any keyboard event, and some mods only look at their key
 * when such an event arrives (puffish_skills: the skills screen). A keyboard press is consumed during its own event,
 * so a click still pending at the next tick came from elsewhere: send an empty key event to get it read.
 */
final class ManetteClient {
    private static final String[] KEYS = {"key.puffish_skills.open"};

    static void tick(ClientTickEvent.Post ev) {
        var mc = Minecraft.getInstance();
        if (mc.player == null || mc.screen != null) return;
        for (var key : mc.options.keyMappings)
            if (waiting(key)) {
                NeoForge.EVENT_BUS.post(new InputEvent.Key(GLFW.GLFW_KEY_UNKNOWN, 0, GLFW.GLFW_PRESS, 0));
                return;
            }
    }

    private static boolean waiting(KeyMapping key) {
        if (key.clickCount == 0) return false;
        for (var name : KEYS)
            if (name.equals(key.getName())) return true;
        return false;
    }
}
