package fr.dune.ui.client;

import fr.dune.ui.House;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.ClickEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.Style;
import org.lwjgl.glfw.GLFW;

/** The war table: the lands and the worlds in the colours of who holds them. The drawing is in WarMapView. */
final class WarMapScreen extends Screen implements WarMapView.Canvas {
    private final WarMapView view;
    private GuiGraphics graphics;

    WarMapScreen(WarMapView view) {
        super(Component.translatable("dune.map.title"));
        this.view = view;
    }

    @Override
    protected void init() {
        view.layout(this, width, height);
    }

    @Override
    public void renderBackground(GuiGraphics g, int mouseX, int mouseY, float partial) {
        g.fillGradient(0, 0, width, height, 0x800C0909, 0xC00C0909);
    }

    @Override
    @SuppressWarnings("deprecation") // drawManaged: the map is thousands of small fills, drawn in one batch
    public void render(GuiGraphics g, int mouseX, int mouseY, float partial) {
        super.render(g, mouseX, mouseY, partial);
        graphics = g;
        g.drawManaged(() -> view.draw(this, mouseX, mouseY));
        Messages.dangers(g, partial);
    }

    private void run(String command) {
        if (command.isEmpty()) {
            return;
        }
        onClose();
        Messages.talk(); // what follows opens as a window
        handleComponentClicked(Style.EMPTY.withClickEvent(new ClickEvent(ClickEvent.Action.RUN_COMMAND, command)));
    }

    @Override
    public boolean mouseClicked(double x, double y, int button) {
        if (button == 0) {
            String command = view.click(this, x, y);
            if (command != null) {
                Theme.click();
                run(command);
                return true;
            }
        }
        return super.mouseClicked(x, y, button);
    }

    @Override
    public boolean mouseScrolled(double x, double y, double across, double down) {
        view.scroll(down);
        return true;
    }

    @Override
    public boolean keyPressed(int key, int scan, int modifiers) {
        if (key == GLFW.GLFW_KEY_RIGHT || key == GLFW.GLFW_KEY_DOWN || key == GLFW.GLFW_KEY_TAB) {
            view.step(this, (modifiers & GLFW.GLFW_MOD_SHIFT) != 0 ? -1 : 1);
            return true;
        }
        if (key == GLFW.GLFW_KEY_LEFT || key == GLFW.GLFW_KEY_UP) {
            view.step(this, -1);
            return true;
        }
        if (key == GLFW.GLFW_KEY_PAGE_UP || key == GLFW.GLFW_KEY_PAGE_DOWN) {
            view.scroll(key == GLFW.GLFW_KEY_PAGE_UP ? 5 : -5);
            return true;
        }
        String command = null;
        if (key == GLFW.GLFW_KEY_ENTER || key == GLFW.GLFW_KEY_KP_ENTER) {
            command = view.press(0);
        } else if (key >= GLFW.GLFW_KEY_1 && key <= GLFW.GLFW_KEY_9) {
            command = view.press(key - GLFW.GLFW_KEY_1);
        }
        if (command != null) {
            Theme.click();
            run(command);
            return true;
        }
        return super.keyPressed(key, scan, modifiers);
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }

    // ---- what the view draws with

    @Override
    public void fill(int x0, int y0, int x1, int y1, int color) {
        graphics.fill(x0, y0, x1, y1, color);
    }

    @Override
    public void panel(int x0, int y0, int x1, int y1, int edge, int fill, int n, int k) {
        Theme.panel(graphics, x0, y0, x1, y1, edge, fill, n, k);
    }

    @Override
    public void banner(String house, int x, int y, int w, int h) {
        House side = House.of(house);
        if (side != null) {
            graphics.flush(); // the plate under the banner waits in the batch: drawn later, it would hide the banner
            Theme.banner(graphics, side, x, y, w, h, 1);
        }
    }

    @Override
    public void text(String text, int x, int y, int color, boolean titleFace) {
        graphics.drawString(font, face(text, titleFace), x, y, color, true);
    }

    @Override
    public int width(String text, boolean titleFace) {
        return font.width(face(text, titleFace));
    }

    private static Component face(String text, boolean titleFace) {
        return titleFace ? Theme.title(text) : Component.literal(text);
    }

    @Override
    public String tr(String key, Object... args) {
        return Component.translatable(key, args).getString();
    }

    @Override
    public int color(String house) {
        House side = House.of(house);
        return side == null ? Theme.DIM : side.color;
    }

    @Override
    public void clip(int x0, int y0, int x1, int y1) {
        graphics.flush();
        graphics.enableScissor(x0, y0, x1, y1);
    }

    @Override
    public void unclip() {
        graphics.flush();
        graphics.disableScissor();
    }
}
