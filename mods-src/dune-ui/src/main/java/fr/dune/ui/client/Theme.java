package fr.dune.ui.client;

import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.PoseStack;
import fr.dune.ui.DuneUi;
import fr.dune.ui.House;
import java.util.Locale;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.Style;
import net.minecraft.sounds.SoundEvents;

/** Basalt panels with stepped corners, a carved band and one title face. */
final class Theme {
    static final int BASALT = 0xEC181414;
    static final int SLAB = 0xFF26201F;
    static final int GROOVE = 0xFF0E0B0B;
    static final int SANDSTONE = 0xFFC9A56B;
    static final int BRONZE = 0xFF7A5838;
    static final int BONE = 0xFFECE0C6;
    static final int DIM = 0xFFA8967C;
    static final int SPICE = 0xFFE6802C;
    static final int DANGER = 0xFFD63A28;

    /** What tools/ui_mod_assets.py draws. A text with anything else keeps the font of the game. */
    private static final String GLYPHS = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'’-.,:!?¿¡+/()%"
            + "ÁÉÍÓÚĆŃŚŹÀÈÌÒÙÂÊÎÔÛÄËÏÖÜÃÕÑŻÇĄĘŁ";
    private static final Style TITLE = Style.EMPTY.withFont(DuneUi.id("title"));

    private Theme() {
    }

    static Font font() {
        return Minecraft.getInstance().font;
    }

    static Component title(Component text) {
        return title(text.getString());
    }

    static Component title(String text) {
        String upper = text.toUpperCase(Locale.ROOT);
        for (int i = 0; i < upper.length(); i++) {
            if (GLYPHS.indexOf(upper.charAt(i)) < 0) {
                return Component.literal(text);
            }
        }
        return Component.literal(upper).withStyle(TITLE);
    }

    static int mix(int a, int b, float part) {
        int out = 0xFF000000;
        for (int shift = 0; shift <= 16; shift += 8) {
            int from = a >> shift & 255;
            out |= Math.round(from + ((b >> shift & 255) - from) * part) << shift;
        }
        return out;
    }

    static int alpha(int color, float alpha) {
        return Math.round((color >>> 24) * alpha) << 24 | color & 0xFFFFFF;
    }

    /** Text at a scale, x being its left edge or its middle. */
    static void text(GuiGraphics g, Component text, float x, float y, float scale, int color, boolean centred) {
        if ((color >>> 24) < 8) { // the game draws nearly invisible text at full strength
            return;
        }
        PoseStack pose = g.pose();
        pose.pushPose();
        pose.translate(centred ? x - font().width(text) * scale / 2 : x, y, 0);
        pose.scale(scale, scale, 1);
        g.drawString(font(), text, 0, 0, color, true);
        pose.popPose();
    }

    /** Text cut at a width. */
    static void text(GuiGraphics g, Component text, int x, int y, float scale, int color, boolean centred, int room) {
        if (font().width(text) <= room) {
            text(g, text, x, y, scale, color, centred);
        } else {
            g.drawString(font(), font().plainSubstrByWidth(text.getString(), room - 6) + "...", x, y, color);
        }
    }

    /** The largest scale, in halves, at which the text fits. */
    static float fit(Component text, float scale, int width) {
        while (scale > 0.5F && font().width(text) * scale > width) {
            scale -= 0.5F;
        }
        return scale;
    }

    static void panel(GuiGraphics g, int x0, int y0, int x1, int y1, int edge, int fill) {
        panel(g, x0, y0, x1, y1, edge, fill, 3, 3);
        outline(g, x0 + 3, y0 + 3, x1 - 3, y1 - 3, alpha(mix(edge, 0x181414, 0.66F), (edge >>> 24) / 255F), 3, 3);
    }

    /** x1 and y1 are outside, as everywhere in the game; each corner has n steps of k pixels. */
    static void panel(GuiGraphics g, int x0, int y0, int x1, int y1, int edge, int fill, int n, int k) {
        for (int i = 0; i < n; i++) {
            int in = (n - i) * k;
            g.fill(x0 + in, y0 + i * k, x1 - in, y0 + (i + 1) * k, fill);
            g.fill(x0 + in, y1 - (i + 1) * k, x1 - in, y1 - i * k, fill);
        }
        g.fill(x0, y0 + n * k, x1, y1 - n * k, fill);
        outline(g, x0, y0, x1, y1, edge, n, k);
    }

    private static void outline(GuiGraphics g, int x0, int y0, int x1, int y1, int c, int n, int k) {
        int cut = n * k;
        g.fill(x0 + cut, y0, x1 - cut, y0 + 1, c);
        g.fill(x0 + cut, y1 - 1, x1 - cut, y1, c);
        g.fill(x0, y0 + cut, x0 + 1, y1 - cut, c);
        g.fill(x1 - 1, y0 + cut, x1, y1 - cut, c);
        for (int i = 0; i < n; i++) {
            int in = (n - i) * k, top = y0 + i * k, bottom = y1 - i * k;
            g.fill(x0 + in, top + (i == 0 ? 1 : 0), x0 + in + 1, top + k, c);
            g.fill(x1 - in - 1, top + (i == 0 ? 1 : 0), x1 - in, top + k, c);
            g.fill(x0 + in, bottom - k, x0 + in + 1, bottom - (i == 0 ? 1 : 0), c);
            g.fill(x1 - in - 1, bottom - k, x1 - in, bottom - (i == 0 ? 1 : 0), c);
            g.fill(x0 + in - k, top + k, x0 + in + 1, top + k + 1, c);
            g.fill(x1 - in - 1, top + k, x1 - in + k, top + k + 1, c);
            g.fill(x0 + in - k, bottom - k - 1, x0 + in + 1, bottom - k, c);
            g.fill(x1 - in - 1, bottom - k - 1, x1 - in + k, bottom - k, c);
        }
    }

    /** The carved band under a title: a line with stepped teeth in the middle. */
    static void relief(GuiGraphics g, int x0, int x1, int y, int color) {
        g.fill(x0, y, x1, y + 1, color);
        int middle = (x0 + x1) / 2;
        for (int i = 0; i < 3; i++) {
            int half = 21 - 7 * i;
            g.fill(middle - half, y + 1 + i * 2, middle + half, y + 3 + i * 2, color);
        }
    }

    static void button(GuiGraphics g, int x0, int y0, int x1, int y1, Component label, int color, boolean hot) {
        panel(g, x0, y0, x1, y1, color, mix(0x181414, color, hot ? 0.55F : 0.35F), 2, 3);
        Component title = title(label);
        float scale = fit(title, 1, x1 - x0 - 12);
        text(g, title, (x0 + x1) / 2F, y0 + (y1 - y0 - 7 * scale) / 2F, scale, BONE, true);
    }

    static void banner(GuiGraphics g, House house, int x, int y, int width, int height, float light) {
        RenderSystem.setShaderColor(light, light, light, 1);
        g.blit(house.banner, x, y, width, height, 3, 3, 77, 158, 256, 256);
        RenderSystem.setShaderColor(1, 1, 1, 1);
    }

    static boolean inside(double x, double y, int x0, int y0, int x1, int y1) {
        return x >= x0 && x < x1 && y >= y0 && y < y1;
    }

    static void click() {
        Minecraft.getInstance().getSoundManager().play(SimpleSoundInstance.forUI(SoundEvents.UI_BUTTON_CLICK, 1));
    }
}
