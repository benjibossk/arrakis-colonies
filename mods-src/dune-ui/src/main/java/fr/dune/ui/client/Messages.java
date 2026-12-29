package fr.dune.ui.client;

import com.mojang.logging.LogUtils;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.Iterator;
import java.util.List;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.Gui;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.ChatScreen;
import net.minecraft.network.chat.Component;
import net.minecraft.util.FormattedCharSequence;
import net.neoforged.neoforge.client.event.ClientChatReceivedEvent;
import org.jetbrains.annotations.Nullable;
import org.slf4j.Logger;

/** Takes the messages of the pack out of the chat: a card, a warning, a conversation, and the journal. */
final class Messages {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final int GATHER = 3;       // ticks without a new message before a group is shown
    private static final int LONGEST_GATHER = 12;
    private static final int JUST_NOW = 40;    // ticks after a click on somebody, during which an answer opens a window
    private static final int KEPT = 300;
    private static final int SHOWN = 4;
    private static final int LATE = 200;       // ticks: older news stays in the journal only
    private static final int HURRIED = 60;     // ticks a card stays when others wait

    private static final List<Entry> JOURNAL = new ArrayList<>();
    private static final List<Entry> GATHERED = new ArrayList<>();
    private static final Deque<Card> WAITING = new ArrayDeque<>();
    private static final List<Card> CARDS = new ArrayList<>();
    private static final Deque<Card> WARNINGS = new ArrayDeque<>();
    @Nullable
    private static Entry question;
    @Nullable
    private static Entry later; // a window that came while another was open
    private static int now;
    private static int firstGathered;
    private static int lastGathered;
    private static int touched = -JUST_NOW;
    private static int spoke = -JUST_NOW; // same, but only for somebody, an answer or a command typed

    private static final class Card {
        final Entry entry;
        final Component text;
        final boolean more;
        final int life;
        int age;
        int waited;
        boolean drawn;

        Card(Entry entry, int life) {
            this.entry = entry;
            this.text = entry.text();
            this.more = false;
            this.life = life;
        }

        Card(Entry entry) {
            this.entry = entry;
            int brief = entry.brief();
            this.text = entry.text(brief);
            this.more = brief < entry.lines().size();
            this.life = 80 + Math.min(200, text.getString().length() * 2);
        }

        /** Too late, or its time is over. */
        boolean done(boolean hurry) {
            if (!drawn) {
                return ++waited > LATE && !danger();
            }
            if (hurry && age >= HURRIED) {
                age = Math.max(age, life - 12); // it fades
            }
            return ++age >= life;
        }

        boolean danger() {
            return entry.topic() == Topic.DANGER;
        }

        float light(float partial) {
            return Math.clamp(Math.min((age + partial) / 5, (life - age - partial) / 12), 0, 1);
        }
    }

    private Messages() {
    }

    static List<Entry> journal() {
        return JOURNAL;
    }

    /** The last message that waits for an answer. */
    @Nullable
    static Entry question() {
        return question;
    }

    static void answered(Entry entry) {
        if (question == entry) {
            question = null;
        }
        if (later == entry) {
            later = null;
        }
    }

    /** The player has just used something or somebody: what comes back is an answer. */
    static void touch() {
        touched = now;
    }

    /** The player talks to somebody, answers one or types a command. */
    static void talk() {
        spoke = now;
        touch();
    }

    static void clear() {
        JOURNAL.clear();
        GATHERED.clear();
        WAITING.clear();
        CARDS.clear();
        WARNINGS.clear();
        question = null;
        later = null;
        now = 0;
        touched = -JUST_NOW;
        spoke = -JUST_NOW;
    }

    static void received(ClientChatReceivedEvent.System event) {
        Minecraft minecraft = Minecraft.getInstance();
        if (event.isOverlay() || minecraft.level == null) {
            return;
        }
        Entry entry = Entry.read(event.getMessage(), minecraft.level.getDayTime() / 24000 + 1);
        if (entry == null) {
            return;
        }
        if (!UiClient.ALSO_CHAT.get()) {
            event.setCanceled(true);
            LOGGER.info("[CHAT] {}", event.getMessage().getString()); // the chat would have written it
        }
        if (GATHERED.isEmpty()) {
            firstGathered = now;
        }
        lastGathered = now;
        int last = GATHERED.size() - 1;
        if (last >= 0 && entry.follows(GATHERED.get(last))) {
            GATHERED.set(last, GATHERED.get(last).with(entry));
        } else {
            GATHERED.add(entry);
        }
    }

    static void tick(Minecraft minecraft) {
        now++;
        if (!GATHERED.isEmpty() && (now - lastGathered >= GATHER || now - firstGathered >= LONGEST_GATHER)) {
            conversation(GATHERED).forEach(entry -> show(minecraft, entry));
            GATHERED.clear();
        }
        if (minecraft.screen instanceof OathScreen || minecraft.screen instanceof JournalScreen) {
            return; // nothing is drawn behind them: what is said waits
        }
        // the next window: once the player is free, and not while the answer to what they just said is on its way
        if (later != null && minecraft.screen == null && now - spoke >= JUST_NOW && safe(minecraft)) {
            Entry next = later;
            later = null;
            minecraft.setScreen(new TalkScreen(next));
            return;
        }
        boolean covered = covered(minecraft);
        if (!minecraft.options.hideGui) {
            CARDS.removeIf(card -> (!covered || card.danger()) && card.done(!WAITING.isEmpty()));
        }
        if (!WARNINGS.isEmpty() && ++WARNINGS.peek().age >= WARNINGS.peek().life) {
            WARNINGS.poll();
        }
        if (!covered) {
            WAITING.removeIf(card -> ++card.waited > LATE && !card.danger());
        }
        for (Iterator<Card> waiting = WAITING.iterator(); waiting.hasNext(); ) {
            Card next = waiting.next();
            long taken = CARDS.stream().filter(card -> !covered || card.danger()).count();
            if (taken >= SHOWN) {
                break;
            }
            if (!covered || next.danger()) {
                CARDS.add(next);
                waiting.remove();
            }
        }
    }

    /**
     * A window other than the chat (a dialog, a building tool, an inventory): the cards would be drawn
     * over it, so they wait, without ageing. Dangers are still shown.
     */
    private static boolean covered(Minecraft minecraft) {
        return minecraft.screen != null && !(minecraft.screen instanceof ChatScreen || minecraft.screen instanceof JournalScreen || minecraft.screen instanceof OathScreen);
    }

    /** After a click on somebody, a menu sent line by line is one window, whatever its lines talk about. */
    private static List<Entry> conversation(List<Entry> gathered) {
        if (now - touched >= JUST_NOW || gathered.stream().allMatch(entry -> entry.answers().isEmpty())) {
            return List.copyOf(gathered);
        }
        List<Entry> shown = new ArrayList<>();
        int window = -1;
        for (Entry entry : gathered) {
            if (window >= 0 && entry.belongs(shown.get(window))) {
                shown.set(window, shown.get(window).with(entry));
                continue;
            }
            if (entry.belongs(entry)) {
                window = shown.size();
            }
            shown.add(entry);
        }
        return shown;
    }

    private static void show(Minecraft minecraft, Entry entry) {
        JOURNAL.add(entry);
        if (JOURNAL.size() > KEPT) {
            JOURNAL.removeFirst();
        }
        if (!entry.answers().isEmpty()) {
            question = entry;
            boolean free = minecraft.screen == null || minecraft.screen instanceof TalkScreen;
            // a mission's step or news of the war often follows a block placed or a bottle drunk: it must not stop the player
            boolean busy = entry.topic() == Topic.WAR || entry.key().startsWith("dune.op.");
            boolean asked = now - (busy ? spoke : touched) < JUST_NOW;
            if (free && safe(minecraft) && asked) {
                if (minecraft.screen instanceof TalkScreen) {
                    later = entry; // never over a window being read
                } else {
                    minecraft.setScreen(new TalkScreen(entry));
                }
                return;
            }
        }
        if (entry.topic() == Topic.DANGER && entry.red()) {
            WARNINGS.add(new Card(entry, 120));
        } else {
            WAITING.add(new Card(entry));
        }
    }

    private static boolean safe(Minecraft minecraft) {
        return minecraft.player != null && minecraft.player.isAlive() && minecraft.player.hurtTime == 0;
    }

    // ---------- drawing ----------
    static void render(GuiGraphics g, float partial) {
        Minecraft minecraft = Minecraft.getInstance();
        if (minecraft.options.hideGui || minecraft.screen instanceof OathScreen || minecraft.screen instanceof JournalScreen
                || minecraft.screen instanceof TalkScreen) {
            return; // a dialog draws the dangers itself, over its own panel
        }
        draw(minecraft, g, partial);
    }

    /** The dangers over a dialog: a worm does not wait for the end of a talk. */
    static void dangers(GuiGraphics g, float partial) {
        Minecraft minecraft = Minecraft.getInstance();
        if (minecraft.options.hideGui) {
            return;
        }
        g.pose().pushPose();
        g.pose().translate(0, 0, 300);
        draw(minecraft, g, partial);
        g.pose().popPose();
    }

    private static void draw(Minecraft minecraft, GuiGraphics g, float partial) {
        Font font = minecraft.font;
        int width = g.guiWidth(), height = g.guiHeight();
        if (!WARNINGS.isEmpty()) {
            warning(g, font, width, WARNINGS.peek(), partial);
        }
        int w = Math.min(172, width * 38 / 100);
        int y = Math.max(height * 36 / 100, 88); // the map is above
        int floor = height - (minecraft.screen instanceof ChatScreen ? 16 : 30);
        boolean covered = covered(minecraft);
        for (Card card : CARDS) {
            if (covered && !card.danger()) {
                continue;
            }
            y = card(g, font, width, y, w, floor, card, partial);
            if (y < 0) {
                return;
            }
        }
    }

    /** Returns the height for the next card, or -1 when there is no room left. */
    private static int card(GuiGraphics g, Font font, int width, int y, int w, int floor, Card card, float partial) {
        Entry entry = card.entry;
        List<FormattedCharSequence> lines = font.split(card.text, w - 34);
        boolean asks = !entry.answers().isEmpty() && entry == question, hint = asks || card.more;
        int room = Math.max(1, Math.min(9, (floor - y - (hint ? 34 : 24)) / 10));
        boolean cut = lines.size() > room;
        int shown = Math.min(lines.size(), room);
        int h = 22 + shown * 10 + (hint ? 11 : 0);
        if (y + h > floor) {
            return -1;
        }
        card.drawn = true;
        float light = card.light(partial);
        int x = width - w - 4 + Math.round((1 - Math.min(1, (card.age + partial) / 5)) * 14);
        int color = Theme.alpha(entry.color(), light);
        Theme.panel(g, x, y, x + w, y + h, color, Theme.alpha(Theme.BASALT, light), 2, 2);
        entry.topic().icon(g, x + 9, y + 8, color);
        Component heading = Theme.title(entry.heading());
        Theme.text(g, heading, x + 27, y + 7, Theme.fit(heading, 1, w - 34), color, false);
        if (light > 0.05F) {
            for (int i = 0; i < shown; i++) {
                int end = g.drawString(font, lines.get(i), x + 27, y + 18 + i * 10, Theme.alpha(Theme.BONE, light));
                if (cut && i == shown - 1) {
                    g.drawString(font, "...", Math.min(end, x + w - 12), y + 18 + i * 10, Theme.alpha(Theme.DIM, light));
                }
            }
            if (hint) {
                g.drawString(font, Component.translatable(asks ? "dune.ui.answer" : "dune.ui.more", UiClient.JOURNAL.getTranslatedKeyMessage()),
                        x + 27, y + 19 + shown * 10, Theme.alpha(Theme.SPICE, light));
            }
        }
        return y + h + 4;
    }

    private static void warning(GuiGraphics g, Font font, int width, Card card, float partial) {
        int w = Math.min(300, width - 40);
        List<FormattedCharSequence> lines = font.split(card.entry.text(), w - 28);
        int h = 32 + lines.size() * 10, x = (width - w) / 2, y = 18; // under a boss bar
        float light = card.light(partial);
        int red = Theme.alpha(Theme.DANGER, light);
        Theme.panel(g, x, y, x + w, y + h, red, Theme.alpha(Theme.BASALT, light));
        Theme.text(g, Theme.title(card.entry.heading()), width / 2F, y + 9, 1.5F, red, true);
        if (light > 0.05F) {
            for (int i = 0; i < lines.size(); i++) {
                FormattedCharSequence line = lines.get(i);
                g.drawString(font, line, (width - font.width(line)) / 2, y + 23 + i * 10, Theme.alpha(Theme.BONE, light));
            }
        }
        int left = Math.round((w - 40) * (1 - (card.age + partial) / card.life));
        g.fill(x + 20, y + h - 6, x + 20 + Math.max(0, left), y + h - 5, red);
    }

    /** The titles of the game, in the title face. */
    static void title(GuiGraphics g, float partial) {
        Minecraft minecraft = Minecraft.getInstance();
        Gui gui = minecraft.gui;
        if (minecraft.options.hideGui || gui.title == null || gui.titleTime <= 0 || minecraft.screen instanceof OathScreen) {
            return;
        }
        float age = gui.titleFadeInTime + gui.titleStayTime + gui.titleFadeOutTime - gui.titleTime + partial;
        float left = gui.titleTime - partial;
        float light = Math.clamp(Math.min(gui.titleFadeInTime == 0 ? 1 : age / gui.titleFadeInTime,
                gui.titleFadeOutTime == 0 ? 1 : left / gui.titleFadeOutTime), 0, 1);
        int width = g.guiWidth(), y = g.guiHeight() / 2 - 44;
        Component title = Theme.title(gui.title);
        int color = Theme.alpha(color(gui.title, Theme.BONE), light);
        float scale = Theme.fit(title, 3, width - 40);
        int w = Math.round(minecraft.font.width(title) * scale);
        Theme.text(g, title, width / 2F, y, scale, color, true);
        if (light > 0.05F && w > 0) {
            int half = Math.min(width / 2 - 10, w / 2 + 20), under = y + Math.round(9 * scale) + 3;
            Theme.relief(g, width / 2 - half, width / 2 + half, under, Theme.alpha(Theme.SANDSTONE, light));
            if (gui.subtitle != null) {
                List<FormattedCharSequence> lines = minecraft.font.split(gui.subtitle, Math.min(340, width - 40));
                for (int i = 0; i < lines.size(); i++) {
                    FormattedCharSequence line = lines.get(i);
                    g.drawString(minecraft.font, line, (width - minecraft.font.width(line)) / 2, under + 13 + i * 10,
                            Theme.alpha(Theme.BONE, light));
                }
            }
        }
    }

    /** The line above the hotbar, on a slab. */
    static void overlay(GuiGraphics g, float partial) {
        Minecraft minecraft = Minecraft.getInstance();
        Gui gui = minecraft.gui;
        if (minecraft.options.hideGui || gui.overlayMessageString == null || gui.overlayMessageTime <= 0) {
            return;
        }
        float light = Math.clamp((gui.overlayMessageTime - partial) / 12, 0, 1);
        if (light < 0.05F) {
            return;
        }
        int w = minecraft.font.width(gui.overlayMessageString);
        if (w == 0) {
            return;
        }
        int x = (g.guiWidth() - w) / 2, y = g.guiHeight() - Math.max(72, Math.max(gui.leftHeight, gui.rightHeight) + 13);
        Theme.panel(g, x - 9, y - 4, x + w + 9, y + 12, Theme.alpha(Theme.BRONZE, light),
                Theme.alpha(Theme.BASALT, light * 0.85F), 2, 2);
        g.drawString(minecraft.font, gui.overlayMessageString, x, y, Theme.alpha(Theme.BONE, light));
    }

    private static int color(Component text, int otherwise) {
        return text.getStyle().getColor() == null ? otherwise : 0xFF000000 | text.getStyle().getColor().getValue();
    }
}
