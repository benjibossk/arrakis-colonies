package fr.dune.ui.client;

import java.util.regex.Pattern;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Component;

/** What a message is about, from the second part of its key. */
enum Topic {
    WAR(0xFF5CB8EC, "war", "act", "kanly", "duel", "jihad", "camp", "raid", "arena", "ctg", "boss", "officer", "bout",
            "landsraad", "defect", "prv", "srt", "pri", "lvb", "map"),
    TRADE(0xFFC9A56B, "choam", "merchant", "caravan", "guild", "heighliner", "voyage", "harvest", "smug", "smb", "spr", "lift",
            "imperium", "livery", "sur", "hop"),
    PEOPLE(0xFFB09CE8, "house", "sietch", "temple", "npc", "story", "oath", "home", "welcome", "tleilax", "banquet",
            "agony", "voice", "farok", "school", "team", "faction", "prana", "vil", "dmd", "csl"),
    DANGER(0xFFD63A28, "surv", "storm", "seeker", "poison", "atomic", "noise"),
    STANDING(0xFF5CAA80, "rep", "why", "rank", "skill", "hskill", "thr", "bnr", "hlm", "ttl"),
    WORLD(0xFFDEBE82);

    /** Said by the survival or the poison script without being a warning. */
    private static final Pattern HARMLESS = Pattern.compile(
            "dune\\.(surv\\.(windtrap|stilltent|fremkit|ride|no_worm|worm_lost|thumper|storm_end|eruption)|poison\\.(hint|how)).*");

    final int color;
    private final String[] keys;

    Topic(int color, String... keys) {
        this.color = color;
        this.keys = keys;
    }

    Component label() {
        return Component.translatable("dune.ui.topic." + name().toLowerCase(java.util.Locale.ROOT));
    }

    static Topic of(String key) {
        String[] parts = key.split("\\.");
        if (key.startsWith("entity.")) {
            return PEOPLE;
        }
        if (key.equals("dune.poison.hint")) {
            return TRADE; // the smuggler speaks of his other goods
        }
        if (HARMLESS.matcher(key).matches()) {
            return WORLD;
        }
        if (key.equals("dune.harvest.sign") || key.equals("dune.harvest.left") || key.equals("dune.wake.seen")
                || key.equals("dune.gue.worm")) {
            return DANGER; // the worm is coming
        }
        if (key.equals("dune.brk.warning")) {
            return DANGER; // a slow rocket is going through the shield
        }
        if (key.startsWith("dune.harvest.")) {
            return WORLD; // a patrol or a hook, not a sale
        }
        if (parts.length > 1 && parts[1].startsWith("ct_")) {
            return TRADE; // a trade contract: ct_title, ct_taken, ct_loaded...
        }
        for (Topic topic : values()) {
            for (String start : topic.keys) {
                if (parts.length > 1 && parts[1].equals(start)) {
                    return topic;
                }
            }
        }
        return WORLD;
    }

    /** 11 x 11, drawn with the same square pixels as the title face. */
    void icon(GuiGraphics g, int x, int y, int c) {
        switch (this) {
            case WAR -> {
                for (int i = 0; i < 11; i++) {
                    g.fill(x + i, y + i, x + i + 1, y + i + 1, c);
                    g.fill(x + 10 - i, y + i, x + 11 - i, y + i + 1, c);
                }
                g.fill(x, y + 8, x + 3, y + 9, c);
                g.fill(x + 8, y + 8, x + 11, y + 9, c);
            }
            case TRADE -> {
                g.renderOutline(x + 1, y + 1, 9, 9, c);
                g.renderOutline(x + 4, y + 4, 3, 3, c);
            }
            case PEOPLE -> {
                g.renderOutline(x + 3, y, 5, 5, c);
                g.fill(x + 2, y + 6, x + 9, y + 7, c);
                g.fill(x + 1, y + 7, x + 2, y + 11, c);
                g.fill(x + 9, y + 7, x + 10, y + 11, c);
            }
            case DANGER -> {
                for (int i = 0; i < 6; i++) {
                    g.fill(x + 5 - i, y + i * 2, x + 6 - i, y + i * 2 + 1, c);
                    g.fill(x + 5 + i, y + i * 2, x + 6 + i, y + i * 2 + 1, c);
                }
                g.fill(x, y + 10, x + 11, y + 11, c);
                g.fill(x + 5, y + 4, x + 6, y + 7, c);
                g.fill(x + 5, y + 8, x + 6, y + 9, c);
            }
            case STANDING -> {
                for (int i = 0; i < 4; i++) {
                    g.fill(x + 4 - i, y + 1 + i * 3, x + 7 + i, y + 2 + i * 3, c);
                }
            }
            default -> {
                g.renderOutline(x + 1, y + 1, 9, 9, c);
                g.fill(x + 1, y + 5, x + 10, y + 6, c);
            }
        }
    }
}
