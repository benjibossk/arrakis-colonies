package fr.dune.ui.client;

import java.util.ArrayList;
import java.util.List;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;
import net.minecraft.util.FormattedCharSequence;
import net.minecraft.util.Mth;
import org.jetbrains.annotations.Nullable;

/** Everything the pack has said since the player joined, newest first. */
final class JournalScreen extends Screen {
    private static final int TAB = 15;
    private static final int LINE = 10;

    private record Row(Entry entry, List<FormattedCharSequence> lines, int y, int height) {
    }

    @Nullable
    private static Topic filter;

    private final List<Row> rows = new ArrayList<>();
    private int x0;
    private int x1;
    private int y0;
    private int y1;
    private int list;
    private int top;
    private int bottom;
    private int content;
    private int scroll;
    private int known = -1;

    JournalScreen() {
        super(Component.translatable("dune.ui.journal"));
    }

    @Override
    protected void init() {
        int w = Math.min(width - 12, 560), h = Math.min(height - 12, 340);
        x0 = (width - w) / 2;
        x1 = x0 + w;
        y0 = (height - h) / 2;
        y1 = y0 + h;
        list = x0 + 14 + Math.min(100, w / 4) + 8;
        top = y0 + 40;
        bottom = y1 - 26;
        fill();
    }

    private void fill() {
        rows.clear();
        known = Messages.journal().size();
        int y = 0;
        for (int i = known - 1; i >= 0; i--) {
            Entry entry = Messages.journal().get(i);
            if (filter != null && entry.topic() != filter) {
                continue;
            }
            Component text = entry.speaker() == null ? entry.text()
                    : Component.empty().append(entry.speaker()).append(": ").append(entry.text());
            List<FormattedCharSequence> lines = font.split(text, x1 - list - 84);
            int h = Math.max(1, lines.size()) * LINE + 8;
            rows.add(new Row(entry, lines, y, h));
            y += h + 3;
        }
        content = y;
        scroll = Mth.clamp(scroll, 0, limit());
    }

    private int limit() {
        return Math.max(0, content - (bottom - top));
    }

    @Override
    public void tick() {
        if (known != Messages.journal().size()) {
            fill();
        }
    }

    @Override
    public void renderBackground(GuiGraphics g, int mouseX, int mouseY, float partial) {
        g.fill(0, 0, width, height, 0x900C0909);
        Theme.panel(g, x0, y0, x1, y1, Theme.SANDSTONE, Theme.BASALT);
    }

    @Override
    public void render(GuiGraphics g, int mouseX, int mouseY, float partial) {
        super.render(g, mouseX, mouseY, partial);
        Theme.text(g, Theme.title(title), x0 + 16, y0 + 13, 1.5F, Theme.BONE, false);
        Theme.relief(g, x0 + 14, x1 - 14, y0 + 29, Theme.BRONZE);
        for (int i = 0; i <= Topic.values().length; i++) {
            Topic topic = i == 0 ? null : Topic.values()[i - 1];
            int y = top + i * TAB;
            boolean on = topic == filter;
            int color = topic == null ? Theme.SANDSTONE : topic.color;
            g.fill(x0 + 14, y, list - 8, y + TAB - 2, on ? 0xFF4E3820 : Theme.SLAB);
            g.fill(x0 + 14, y, x0 + 16, y + TAB - 2, on ? color : Theme.BRONZE);
            Component label = topic == null ? Component.translatable("dune.ui.topic.all") : topic.label();
            Theme.text(g, label, x0 + 21, y + 3, 1, on || tabAt(mouseX, mouseY) == i ? Theme.BONE : Theme.DIM, false,
                    list - 8 - x0 - 24);
        }
        g.enableScissor(list, top, x1 - 10, bottom);
        for (Row row : rows) {
            int y = top + row.y - scroll;
            if (y > bottom || y + row.height < top) {
                continue;
            }
            Entry entry = row.entry;
            boolean hot = !entry.answers().isEmpty() && rowAt(mouseX, mouseY) == row;
            g.fill(list, y, x1 - 16, y + row.height, hot ? 0xFF3C3028 : Theme.SLAB);
            g.fill(list, y, list + 2, y + row.height, entry.color());
            entry.topic().icon(g, list + 7, y + (row.height - 11) / 2, entry.color());
            for (int i = 0; i < row.lines.size(); i++) {
                g.drawString(font, row.lines.get(i), list + 24, y + 4 + i * LINE, Theme.BONE);
            }
            Component day = Component.translatable("dune.ui.day", entry.day());
            g.drawString(font, day, x1 - 20 - font.width(day), y + 4, Theme.DIM);
        }
        g.disableScissor();
        if (rows.isEmpty()) {
            g.drawString(font, Component.translatable("dune.ui.journal.empty"), list + 4, top + 4, Theme.DIM);
        }
        if (limit() > 0) {
            int track = bottom - top, size = Math.max(12, track * track / content);
            int at = top + (track - size) * scroll / limit();
            g.fill(x1 - 12, at, x1 - 10, at + size, Theme.BRONZE);
        }
        g.drawString(font, chat(), x0 + 16, y1 - 18, onChat(mouseX, mouseY) ? Theme.BONE : Theme.DIM);
    }

    private static Component chat() {
        return Component.translatable("dune.ui.chat." + (UiClient.ALSO_CHAT.get() ? "on" : "off"));
    }

    private boolean onChat(double x, double y) {
        return Theme.inside(x, y, x0 + 14, y1 - 21, x0 + 18 + font.width(chat()), y1 - 7);
    }

    private int tabAt(double x, double y) {
        int i = Mth.floor((y - top) / TAB);
        return x >= x0 + 14 && x < list - 8 && i >= 0 && i <= Topic.values().length ? i : -1;
    }

    @Nullable
    private Row rowAt(double x, double y) {
        if (Theme.inside(x, y, list, top, x1 - 16, bottom)) {
            for (Row row : rows) {
                if (y >= top + row.y - scroll && y < top + row.y - scroll + row.height) {
                    return row;
                }
            }
        }
        return null;
    }

    @Override
    public boolean mouseClicked(double x, double y, int button) {
        int tab = tabAt(x, y);
        Row row = rowAt(x, y);
        if (tab >= 0) {
            filter = tab == 0 ? null : Topic.values()[tab - 1];
            scroll = 0;
            fill();
        } else if (onChat(x, y)) {
            UiClient.ALSO_CHAT.set(!UiClient.ALSO_CHAT.get());
            UiClient.ALSO_CHAT.save();
        } else if (row != null && !row.entry.answers().isEmpty()) {
            minecraft.setScreen(new TalkScreen(row.entry));
        } else {
            return super.mouseClicked(x, y, button);
        }
        Theme.click();
        return true;
    }

    @Override
    public boolean mouseScrolled(double x, double y, double across, double down) {
        scroll = Mth.clamp(scroll - (int) (down * 24), 0, limit());
        return true;
    }

    @Override
    public boolean keyPressed(int key, int scan, int modifiers) {
        if (UiClient.JOURNAL.matches(key, scan)) {
            onClose();
            return true;
        }
        return super.keyPressed(key, scan, modifiers);
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }
}
