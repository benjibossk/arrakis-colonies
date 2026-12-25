package fr.dune.ui.client;

import com.mojang.blaze3d.systems.RenderSystem;
import fr.dune.ui.House;
import fr.dune.ui.Oaths;
import java.util.List;
import net.minecraft.Util;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;
import net.minecraft.util.FormattedCharSequence;
import net.neoforged.neoforge.network.PacketDistributor;
import org.lwjgl.glfw.GLFW;

/** Six banners over a view of the first world of each House, then the departure. */
final class OathScreen extends Screen {
    private static final int LINE = 10;
    private static final long FADE = 300;
    private static final long ANSWER = 6000;

    private static House selected = House.ATREIDES;

    private House before = selected;
    private long changed;
    private boolean confirming;
    private long sent = -ANSWER;

    // layout
    private boolean small;
    private int titleY;
    private int bannerTop;
    private int bannerHeight;
    private int pitch;
    private int x0;
    private int x1;
    private int y0;
    private int y1;
    private int split;
    private int buttonTop;

    OathScreen() {
        super(Component.translatable("dune.ui.oath.title"));
    }

    @Override
    protected void init() {
        small = height < 300;
        titleY = small ? 8 : 18;
        bannerTop = titleY + (small ? 26 : 36);
        int panelWidth = Math.min(width - 16, Math.max(500, width * 6 / 10));
        x0 = (width - panelWidth) / 2;
        x1 = x0 + panelWidth;
        split = x0 + panelWidth * (width < 420 ? 48 : 56) / 100;
        int inner = 0;
        for (House house : House.values()) {
            int left = 24 + LINE * text(house).size();
            int right = 30 + LINE * goal(house).size() + 32;
            inner = Math.max(inner, Math.max(left, right));
        }
        int margin = small ? 6 : 14;
        y1 = height - margin;
        y0 = y1 - Math.min(inner + 24, height - margin - bannerTop - 60);
        buttonTop = y1 - 36;
        bannerHeight = Math.min(y0 - bannerTop - 10, height * 44 / 100);
        pitch = Math.min((width - 16) / 6, bannerHeight * 77 / 158 + 14);
    }

    private List<FormattedCharSequence> text(House house) {
        return font.split(Component.translatable("dune.ui.oath.text." + house.key), split - x0 - 26);
    }

    private List<FormattedCharSequence> goal(House house) {
        return font.split(Component.translatable("dune.ui.oath.goal." + house.key), x1 - split - 24 - labelWidth());
    }

    private int labelWidth() {
        int widest = 0;
        for (String key : new String[] {"start", "level", "goal"}) {
            widest = Math.max(widest, font.width(Component.translatable("dune.ui.oath." + key)));
        }
        return Math.min(widest + 8, (x1 - split) / 2);
    }

    @Override
    public void tick() {
        if (OathClient.phase() == Oaths.NOTHING) {
            minecraft.setScreen(null);
        }
    }

    // ---------- drawing ----------
    @Override
    public void renderBackground(GuiGraphics g, int mouseX, int mouseY, float partial) {
        House house = leaving() ? OathClient.house() : selected;
        float fade = Math.min(1, (Util.getMillis() - changed) / (float) FADE);
        g.fill(0, 0, width, height, 0xFF0C0909);
        if (fade < 1 && !leaving()) {
            view(g, before, 1);
        }
        view(g, house, leaving() ? 1 : fade);
        g.fillGradient(0, 0, width, height / 2, 0xE00C0909, 0x200C0909);
        g.fillGradient(0, height / 2, width, height, 0x200C0909, 0xE60C0909);
    }

    private void view(GuiGraphics g, House house, float alpha) {
        // fills the window whatever its shape
        float scale = Math.max(width / 960F, height / 540F);
        int w = Math.round(960 * scale), h = Math.round(540 * scale);
        RenderSystem.enableBlend();
        RenderSystem.setShaderColor(1, 1, 1, alpha);
        g.blit(house.view, (width - w) / 2, (height - h) / 2, w, h, 0, 0, 960, 540, 960, 540);
        RenderSystem.setShaderColor(1, 1, 1, 1);
    }

    private static boolean leaving() {
        return OathClient.phase() == Oaths.LEAVING && OathClient.house() != null;
    }

    @Override
    public void render(GuiGraphics g, int mouseX, int mouseY, float partial) {
        super.render(g, mouseX, mouseY, partial);
        if (leaving()) {
            departure(g, OathClient.house());
            return;
        }
        Component title = Theme.title(this.title);
        float scale = Theme.fit(title, small ? 1.5F : 2, width - 24);
        Theme.text(g, title, width / 2F, titleY, scale, Theme.BONE, true);
        int half = Math.min(width / 2 - 12, Math.round(font.width(title) * scale / 2) + 16);
        Theme.relief(g, width / 2 - half, width / 2 + half, titleY + (small ? 14 : 21), Theme.SANDSTONE);

        int rail = pitch * 3 + 6;
        g.fill(width / 2 - rail, bannerTop - 2, width / 2 + rail, bannerTop - 1, Theme.BRONZE);
        g.fill(width / 2 - rail, bannerTop - 1, width / 2 + rail, bannerTop, 0xFF46301E);
        House hovered = bannerAt(mouseX, mouseY);
        for (House house : House.values()) {
            boolean on = house == selected;
            int h = on ? bannerHeight : bannerHeight * 73 / 100, w = h * 77 / 158;
            int x = middle(house) - w / 2;
            Theme.banner(g, house, x, bannerTop, w, h, on ? 1 : house == hovered ? 0.85F : 0.55F);
            if (on) {
                g.renderOutline(x - 2, bannerTop - 2, w + 4, h + 4, house.color);
            } else if (!small || pitch >= 60) {
                Component name = Component.translatable("dune.ui.oath.name." + house.key);
                Theme.text(g, name, middle(house), bannerTop + h + 4, Theme.fit(name, 1, pitch - 2), Theme.BONE, true);
            }
        }
        details(g, mouseX, mouseY);
    }

    private void details(GuiGraphics g, int mouseX, int mouseY) {
        Theme.panel(g, x0, y0, x1, y1, selected.color, Theme.BASALT);
        Component name = Theme.title(Component.translatable("dune.ui.oath.name." + selected.key));
        Theme.text(g, name, x0 + 14, y0 + 13, Theme.fit(name, 1.5F, split - x0 - 24), selected.color, false);
        int y = y0 + 32;
        for (FormattedCharSequence line : text(selected)) {
            g.drawString(font, line, x0 + 14, y, Theme.BONE, true);
            y += LINE;
        }
        g.fill(split, y0 + 12, split + 1, y1 - 12, 0xFF4A3C30);
        int left = split + 12, value = left + labelWidth();
        g.drawString(font, Component.translatable("dune.ui.oath.start"), left, y0 + 13, Theme.DIM);
        g.drawString(font, selected.planetName(), value, y0 + 13, Theme.BONE);
        g.drawString(font, Component.translatable("dune.ui.oath.level"), left, y0 + 24, Theme.DIM);
        for (int i = 0; i < 5; i++) {
            int x = value + i * 8;
            if (i < selected.difficulty) {
                g.fill(x, y0 + 25, x + 6, y0 + 31, selected.color);
            } else {
                g.renderOutline(x, y0 + 25, 6, 6, 0xFF5A4A3C);
            }
        }
        if (value + 44 + font.width(selected.levelName()) < x1 - 8) {
            g.drawString(font, selected.levelName(), value + 44, y0 + 24, Theme.BONE);
        }
        g.drawString(font, Component.translatable("dune.ui.oath.goal"), left, y0 + 35, Theme.DIM);
        y = y0 + 35;
        for (FormattedCharSequence line : goal(selected)) {
            g.drawString(font, line, value, y, Theme.SANDSTONE, true);
            y += LINE;
        }
        boolean waiting = waiting();
        Theme.button(g, left, buttonTop, x1 - 12, buttonTop + 24,
                Component.translatable(waiting ? "dune.ui.oath.wait" : confirming ? "dune.ui.oath.confirm" : "dune.ui.oath.swear"),
                waiting ? Theme.BRONZE : selected.color, !waiting && (confirming || onButton(mouseX, mouseY)));
    }

    private void departure(GuiGraphics g, House house) {
        int w = Math.min(width - 16, 380), h = 84, left = (width - w) / 2, top = (height - h) / 2;
        Theme.panel(g, left, top, left + w, top + h, house.color, Theme.BASALT);
        Component title = Theme.title(house.planetName());
        Theme.text(g, title, width / 2F, top + 14, 2, house.color, true);
        Component text = Component.translatable("dune.ui.oath.leaving." + (house.planet.equals("arrakis") ? "site" : "world"));
        int y = top + 38;
        for (FormattedCharSequence line : font.split(text, w - 28)) {
            g.drawString(font, line, width / 2 - font.width(line) / 2, y, Theme.BONE, true);
            y += LINE;
        }
        // nobody knows how long a new world takes: the light runs, it does not count
        int bar = w - 60, x = left + 30, by = top + h - 16;
        g.fill(x, by, x + bar, by + 3, Theme.GROOVE);
        int at = (int) (Util.getMillis() / 12 % (bar + 60)) - 60;
        g.fill(x + Math.max(0, at), by, x + Math.max(0, Math.min(bar, at + 60)), by + 3, Theme.SPICE);
    }

    // ---------- choosing ----------
    private int middle(House house) {
        return width / 2 + pitch * (house.ordinal() * 2 - 5) / 2;
    }

    private House bannerAt(double x, double y) {
        for (House house : House.values()) {
            int h = house == selected ? bannerHeight : bannerHeight * 73 / 100 + 14;
            if (Theme.inside(x, y, middle(house) - pitch / 2, bannerTop, middle(house) + pitch / 2, bannerTop + h)) {
                return house;
            }
        }
        return null;
    }

    private boolean onButton(double x, double y) {
        return Theme.inside(x, y, split + 12, buttonTop, x1 - 12, buttonTop + 24);
    }

    private boolean waiting() {
        return Util.getMillis() - sent < ANSWER;
    }

    private void select(House house) {
        if (house != selected && !waiting()) {
            before = selected;
            selected = house;
            changed = Util.getMillis();
            confirming = false;
            Theme.click();
        }
    }

    private void press() {
        if (waiting()) {
            return;
        }
        Theme.click();
        if (confirming) {
            confirming = false;
            sent = Util.getMillis();
            PacketDistributor.sendToServer(new Oaths.Choice(selected.key));
        } else {
            confirming = true;
        }
    }

    @Override
    public boolean mouseClicked(double x, double y, int button) {
        if (leaving() || button != 0) {
            return false;
        }
        House house = bannerAt(x, y);
        if (house != null) {
            select(house);
        } else if (onButton(x, y)) {
            press();
        } else {
            confirming = false;
        }
        return true;
    }

    @Override
    public boolean keyPressed(int key, int scan, int modifiers) {
        if (!leaving()) {
            int step = key == GLFW.GLFW_KEY_RIGHT ? 1 : key == GLFW.GLFW_KEY_LEFT ? 5 : 0;
            if (step > 0) {
                select(House.values()[(selected.ordinal() + step) % 6]);
                return true;
            }
            if (key == GLFW.GLFW_KEY_ENTER || key == GLFW.GLFW_KEY_KP_ENTER) {
                press();
                return true;
            }
        }
        return super.keyPressed(key, scan, modifiers);
    }

    /** Escape: the game menu before the choice, which comes back after it; the game itself during the departure. */
    @Override
    public void onClose() {
        if (leaving()) {
            OathClient.hide();
            minecraft.setScreen(null);
        } else {
            minecraft.setScreen(new PauseScreen(true));
        }
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }
}
