package fr.dune.ui.client;

import fr.dune.ui.House;
import java.util.ArrayList;
import java.util.List;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;
import net.minecraft.util.FormattedCharSequence;
import net.minecraft.util.Mth;
import org.lwjgl.glfw.GLFW;

/** Somebody speaks, and the player answers with a click or a digit. The world goes on behind. */
final class TalkScreen extends Screen {
    private static final int ROW = 17;
    private static final int LINE = 10;

    private final Entry entry;
    private final List<FormattedCharSequence> text = new ArrayList<>();
    private int x0;
    private int x1;
    private int y0;
    private int y1;
    private int left;
    private int top;
    private int content;
    private int scroll;
    private int split; // the text scrolls above this line; the answers below it are always whole and in view
    private boolean pinned; // false: too many answers for that, only "Close" stays below and the others follow the text

    TalkScreen(Entry entry) {
        super(entry.heading());
        this.entry = entry;
    }

    private int columns() {
        if (entry.answers().size() <= 4 || x1 - left <= 260) {
            return 1;
        }
        int room = (x1 - left - 18) / 2 - 26; // a label is never cut to make two columns
        return entry.answers().stream().allMatch(a -> font.width(a.label()) <= room) ? 2 : 1;
    }

    @Override
    protected void init() {
        int w = Math.min(width - 16, 440);
        x0 = (width - w) / 2;
        x1 = x0 + w;
        left = x0 + (entry.house() != null && w > 280 ? 76 : 16);
        text.clear();
        for (Component line : entry.lines()) {
            text.addAll(font.split(line, x1 - left - 16));
        }
        int rows = Mth.positiveCeilDiv(entry.answers().size() + 1, columns()), room = height - 40 - 40;
        // two answers and the way out stay whole even in the smallest window (320 x 180)
        // more answers stay in view as long as four lines of text do
        pinned = rows * ROW <= Math.max(room >= 90 ? 3 * ROW : ROW, Math.max(room / 2, room - 10 - 4 * LINE));
        int below = (pinned ? rows : 1) * ROW;
        content = text.size() * LINE + (pinned ? 0 : 6 + Mth.positiveCeilDiv(entry.answers().size(), columns()) * ROW);
        int h = Mth.clamp(content + 6 + below + 44, entry.house() != null ? 118 : 60, height - 40);
        y1 = height - (height < 300 ? 6 : 30);
        y0 = Math.max(6, y1 - h);
        top = y0 + 28;
        split = Math.min(top + content + 6, y1 - 10 - below);
        scroll = Mth.clamp(scroll, 0, limit());
    }

    private int limit() {
        return Math.max(0, content - (split - 4 - top));
    }

    @Override
    public void renderBackground(GuiGraphics g, int mouseX, int mouseY, float partial) {
        g.fillGradient(0, height / 3, width, height, 0x000C0909, 0xA00C0909);
        Theme.panel(g, x0, y0, x1, y1, entry.color(), Theme.BASALT);
    }

    @Override
    public void render(GuiGraphics g, int mouseX, int mouseY, float partial) {
        super.render(g, mouseX, mouseY, partial);
        House house = entry.house();
        if (left - x0 > 20 && house != null) {
            int h = Math.min(98, y1 - y0 - 20), w = h * 77 / 158;
            Theme.banner(g, house, x0 + 14, y0 + 10, w, h, 1);
        }
        Component name = Theme.title(entry.heading());
        Theme.text(g, name, left, y0 + 13, Theme.fit(name, 1, x1 - left - 14), entry.color(), false);
        g.enableScissor(x0, top - 2, x1, split - 3);
        int y = top - scroll;
        for (FormattedCharSequence line : text) {
            g.drawString(font, line, left, y, Theme.BONE);
            y += LINE;
        }
        g.disableScissor();
        int hovered = answerAt(mouseX, mouseY);
        for (int i = 0; i <= entry.answers().size(); i++) {
            int[] box = box(i);
            boolean hot = i == hovered, close = i == entry.answers().size(), moves = !pinned && !close;
            if (moves) {
                g.enableScissor(x0, top - 2, x1, split - 3);
            }
            Theme.panel(g, box[0], box[1], box[2], box[3], hot ? entry.color() : Theme.BRONZE,
                    hot ? Theme.mix(0x181414, entry.color(), 0.4F) : Theme.SLAB, 1, 2);
            Component label = close ? Component.translatable("dune.ui.close") : entry.answers().get(i).label();
            int color = close ? Theme.DIM : Theme.BONE, room = box[2] - box[0] - 26;
            if (!close && i < 10) {
                g.drawString(font, String.valueOf((i + 1) % 10), box[0] + 6, box[1] + 4, Theme.DIM);
            }
            Theme.text(g, label, box[0] + 18, box[1] + 4, 1, color, false, room);
            if (moves) {
                g.disableScissor();
            }
        }
        if (limit() > 0) {
            int track = split - 6 - top, size = Math.max(10, track * track / content);
            int at = top + (track - size) * scroll / limit();
            g.fill(x1 - 9, at, x1 - 7, at + size, Theme.BRONZE);
        }
        if (hovered >= 0 && hovered < entry.answers().size()) {
            g.renderComponentHoverEffect(font, entry.answers().get(hovered).style(), mouseX, mouseY);
        }
        Messages.dangers(g, partial);
    }

    private int[] box(int i) {
        int columns = columns(), w = (x1 - left - 14 - (columns - 1) * 4) / columns;
        if (!pinned && i == entry.answers().size()) {
            return new int[] {left, split, x1 - 14, split + ROW - 2};
        }
        int x = left + i % columns * (w + 4);
        int y = (pinned ? split : top - scroll + text.size() * LINE + 6) + i / columns * ROW;
        return new int[] {x, y, x + w, y + ROW - 2};
    }

    private int answerAt(double x, double y) {
        if (y < top - 2 || y >= y1 - 8) {
            return -1;
        }
        for (int i = 0; i <= entry.answers().size(); i++) {
            int[] box = box(i);
            boolean moves = !pinned && i < entry.answers().size();
            if ((!moves || y < split - 3) && Theme.inside(x, y, box[0], box[1], box[2], box[3])) {
                return i;
            }
        }
        return -1;
    }

    private void answer(int i) {
        Theme.click();
        onClose();
        if (i < entry.answers().size()) {
            Messages.answered(entry);
            Messages.talk(); // the next window follows this one
            handleComponentClicked(entry.answers().get(i).style());
        }
    }

    @Override
    public boolean mouseClicked(double x, double y, int button) {
        int i = answerAt(x, y);
        if (button == 0 && i >= 0) {
            answer(i);
            return true;
        }
        return super.mouseClicked(x, y, button);
    }

    @Override
    public boolean mouseScrolled(double x, double y, double across, double down) {
        scroll = Mth.clamp(scroll - (int) (down * ROW), 0, limit());
        return true;
    }

    @Override
    public boolean keyPressed(int key, int scan, int modifiers) {
        int i = key == GLFW.GLFW_KEY_0 ? 9 : key - GLFW.GLFW_KEY_1;
        if (i >= 0 && i < Math.min(10, entry.answers().size())) {
            answer(i);
            return true;
        }
        return super.keyPressed(key, scan, modifiers);
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }
}
