package fr.dune.ui.client;

import fr.dune.ui.House;
import java.util.ArrayList;
import java.util.List;
import net.minecraft.network.chat.ClickEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.network.chat.Style;
import net.minecraft.network.chat.TextColor;
import net.minecraft.network.chat.contents.PlainTextContents;
import net.minecraft.network.chat.contents.TranslatableContents;
import org.jetbrains.annotations.Nullable;

/** One message of the pack: who speaks, what is said, what can be answered. */
record Entry(Topic topic, String key, @Nullable Component speaker, List<Component> lines, List<Answer> answers,
             boolean red, long day) {
    static final String CHARACTER = "entity.dune.npc_";
    private static final int BRIEF = 130; // characters

    record Answer(Component label, Style style) {
    }

    /** Null when the message is not one of the pack. */
    @Nullable
    static Entry read(Component message, long day) {
        String key = key(message);
        if (key == null) {
            return null;
        }
        List<Answer> answers = new ArrayList<>();
        Component speaker = null;
        Component body;
        if (key.startsWith(CHARACTER) && !message.getSiblings().isEmpty()) {
            speaker = message.plainCopy();
            MutableComponent said = Component.empty();
            for (Component part : message.getSiblings()) {
                if (!said.getSiblings().isEmpty() || !part.getString().strip().equals(":")) {
                    append(said, part, answers);
                }
            }
            body = said.getSiblings().size() == 1 ? uncoloured(said.getSiblings().getFirst()) : said;
        } else {
            MutableComponent whole = Component.empty();
            append(whole, message, answers);
            body = whole.getSiblings().isEmpty() ? whole : uncoloured(whole.getSiblings().getFirst());
        }
        List<Component> lines = new ArrayList<>();
        if (!body.getString().isBlank()) {
            lines.add(body);
        }
        return lines.isEmpty() && answers.isEmpty() ? null
                : new Entry(Topic.of(key), key, speaker, lines, answers, red(message), day);
    }

    /** Messages of the same moment read as one: a line and its buttons, a character who says three sentences. */
    Entry with(Entry added) {
        Entry next = added.row();
        List<Component> allLines = new ArrayList<>(lines);
        allLines.addAll(next.lines);
        List<Answer> allAnswers = new ArrayList<>(answers);
        allAnswers.addAll(next.answers);
        return new Entry(topic, key, speaker, allLines, allAnswers, red || next.red, day);
    }

    /** A line of a menu, a name then its buttons: the name goes on the buttons, or nobody knows what they are for. */
    private Entry row() {
        if (speaker != null || answers.isEmpty() || lines.size() != 1) {
            return this;
        }
        String name = lines.getFirst().getString().strip();
        if (name.length() > 48 || name.isEmpty() || ".?!:\u3002\uFF1F\uFF01\uFF1A\u2026".indexOf(name.charAt(name.length() - 1)) >= 0) {
            return this;
        }
        List<Answer> named = answers.stream()
                .map(answer -> new Answer(Component.literal(name + " - ").append(answer.label), answer.style)).toList();
        return new Entry(topic, key, null, List.of(), named, red, day);
    }

    /** Part of what somebody answers to a click, and not news that came at the same moment. */
    boolean belongs(Entry first) {
        return topic != Topic.STANDING && topic != Topic.DANGER && !red
                && (speaker == null || first.speaker != null && speaker.getString().equals(first.speaker.getString()));
    }

    boolean follows(Entry first) {
        if (speaker != null) {
            return first.speaker != null && speaker.getString().equals(first.speaker.getString());
        }
        return first.speaker != null ? !answers.isEmpty() : topic == first.topic && red == first.red
                || !answers.isEmpty() && lines.isEmpty();
    }

    Component heading() {
        return speaker != null ? speaker : topic.label();
    }

    @Nullable
    House house() {
        return speaker == null ? null : House.ofCharacter(key);
    }

    int color() {
        House house = house();
        return red ? Theme.DANGER : house != null ? house.color : topic.color;
    }

    Component text() {
        return text(lines.size());
    }

    /** How many of the lines go on a card: a whole menu is read in its window or in the journal. */
    int brief() {
        int count = 1, length = lines.isEmpty() ? 0 : lines.getFirst().getString().length();
        while (count < lines.size() && length + lines.get(count).getString().length() <= BRIEF) {
            length += lines.get(count++).getString().length();
        }
        return Math.min(count, lines.size());
    }

    Component text(int count) {
        MutableComponent all = Component.empty();
        for (int i = 0; i < count; i++) {
            all.append(i == 0 ? "" : " ").append(lines.get(i));
        }
        return all;
    }

    @Nullable
    private static String key(Component message) {
        if (message.getContents() instanceof TranslatableContents text) {
            String key = text.getKey();
            return key.startsWith("dune.") || key.startsWith(CHARACTER) ? key : null;
        }
        boolean empty = message.getContents() instanceof PlainTextContents text && text.text().isBlank();
        if (!empty || message.getSiblings().isEmpty()) {
            return null;
        }
        String first = key(message.getSiblings().getFirst());
        return first != null ? first : inside(message);
    }

    /** A row that starts with a number or the name of an item ("4 x ..."): the first text of the pack in it. */
    @Nullable
    private static String inside(Component row) {
        for (Component part : row.getSiblings()) {
            if (part.getContents() instanceof TranslatableContents text && text.getKey().startsWith("dune.")) {
                return text.getKey();
            }
        }
        return null;
    }

    private static boolean red(Component message) {
        TextColor color = message.getStyle().getColor();
        if (color == null && !message.getSiblings().isEmpty()) {
            color = message.getSiblings().getFirst().getStyle().getColor();
        }
        return color != null && (color.getValue() == 0xFF5555 || color.getValue() == 0xAA0000);
    }

    /** Copies a text without its buttons, which are put aside. */
    private static void append(MutableComponent out, Component part, List<Answer> answers) {
        ClickEvent click = part.getStyle().getClickEvent();
        if (click != null) {
            String label = part.getString().strip();
            if (label.startsWith("[") && label.endsWith("]")) {
                label = label.substring(1, label.length() - 1).strip();
            }
            answers.add(new Answer(Component.literal(label), part.getStyle()));
            return;
        }
        MutableComponent copy = MutableComponent.create(part.getContents()).setStyle(part.getStyle());
        part.getSiblings().forEach(sibling -> append(copy, sibling, answers));
        if (!copy.getString().isBlank() || copy.getString().length() == 1) {
            out.append(copy);
        }
    }

    /** The colour of the whole message is the one of the frame; colours inside the sentence stay. */
    private static Component uncoloured(Component text) {
        return text.copy().withStyle(style -> style.withColor((TextColor) null));
    }
}
