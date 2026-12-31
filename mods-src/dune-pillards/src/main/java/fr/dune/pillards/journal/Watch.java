package fr.dune.pillards.journal;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

/**
 * Reads the saved documents of the pack's scripts and tells what changed: an operation started or closed, a step, a lot
 * opened, an age reached, a step that has not moved for long. One place for all the fronts: no script calls the log.
 * Plain Java (tools/test_play_log.js).
 */
public final class Watch {
    static final long STUCK_MS = 30 * 60_000L;
    /** Fields that hold one operation. */
    private static final String[] RUNS = {"run", "op", "battle", "siege", "front", "raid", "job"};
    /** Fields that hold several, as a list or by name (one per House, one per group). */
    private static final String[] MANY = {"runs", "ops", "trips"};
    private static final String[] IDS = {"id", "kind", "type", "key", "target", "way", "ch"};
    /** What a script keeps of the operations that ended. */
    private static final String[] ENDS = {"done", "lost"};
    private static final String[] NUMBERS = {"num", "id"};
    private static final String[] KINDS = {"kind", "id", "type"};
    private static final String[] LANDS = {"land"};
    private static final String[] STEPS = {"step", "stage", "phase", "wave", "i"};

    private static final List<String> OVER = List.of("won", "lost", "done", "over", "late", "end", "closed", "stopped");

    private static final class Run {
        String what, id, state, step, plan;
        boolean many;
        long since;
        boolean told;
    }

    private final Map<String, Run> runs = new HashMap<>();
    private final Map<String, String> values = new HashMap<>();
    private final Map<String, Integer> seen = new HashMap<>();
    private long lastLook;

    /** True when the raw text of a document differs from the last look: only then is it worth parsing. */
    public boolean changed(String key, String raw) {
        Integer h = raw.hashCode();
        return !h.equals(seen.put(key, h));
    }

    /** Lines to add to the timeline for a document that changed. */
    public List<String> document(String key, Map<?, ?> doc, long now) {
        List<String> out = new ArrayList<>();
        String name = key.startsWith("dune_") ? key.substring(5) : key;
        if (doc.get("era") != null) value(out, key + ".era", text(doc.get("era")), "age of the story: ");
        if (key.equals("dune_lots") && doc.get("did") instanceof Map<?, ?> did) {
            var all = new TreeSet<String>();
            did.keySet().forEach(k -> all.add(String.valueOf(k)));
            String before = values.put(key + ".did", String.join(" ", all));
            if (before != null) for (String lot : all) if (!(" " + before + " ").contains(" " + lot + " ")) out.add("lot opened: " + lot);
        }
        // what is won is kept under "done" by most scripts: without a line here, an operation that closes tells nothing of its end
        boolean first = values.put(key + ".known", "") == null;
        boolean[] told = {false};
        for (String end : ENDS) if (doc.get(end) instanceof Map<?, ?> all) all.forEach((k, v) -> {
            String what = String.valueOf(k), is = String.valueOf(v);
            if (is.equals(values.put(key + "." + end + "." + what, is)) || first) return;
            told[0] = true;
            if (what.matches("[a-z_|]{1,40}")) out.add(name + " " + end + ": " + what.replace('|', ' '));
        });
        Map<String, Run> found = new LinkedHashMap<>();
        for (String field : RUNS) if (doc.get(field) instanceof Map<?, ?> m)
            found.put(key + "." + field, read(m, name + (field.equals("run") ? "" : " " + field), "", false, now));
        for (String field : MANY) {
            if (doc.get(field) instanceof Map<?, ?> all) all.forEach((k, v) -> {
                if (v instanceof Map<?, ?> m) found.put(key + "." + field + "." + k, read(m, name, plain(String.valueOf(k)), true, now));
            });
            else if (doc.get(field) instanceof List<?> all) for (int i = 0; i < all.size(); i++) if (all.get(i) instanceof Map<?, ?> m) {
                // the number of the operation, not its place in the list: the place changes when another one ends
                String num = first(m, NUMBERS);
                found.put(key + "." + field + "." + (num.equals("?") ? "at" + i : num), read(m, name, "", true, now));
            }
        }
        for (String k : new ArrayList<>(runs.keySet())) {
            if (!k.startsWith(key + ".") || found.containsKey(k)) continue;
            Run was = runs.remove(k);
            // its end was just written above: no state is needed to know it ended well or badly
            boolean unfinished = !was.many && !told[0] && (was.state == null || was.state.equals("run"));
            out.add(was.what + " " + was.id + " closed" + (unfinished ? " without a final state (stopped, abandoned or failed to end)"
                : was.state != null ? " (last state " + was.state + ")" : was.step.equals("?") ? "" : " (last step " + was.step + ")")
                + (was.many && !told[0] && doc.get("done") instanceof Map ? ", not noted as won" : ""));
        }
        found.forEach((k, run) -> {
            Run was = runs.put(k, run);
            String what = run.what;
            if (!run.plan.isEmpty() && (was == null || !run.plan.equals(was.plan))) out.add(what + " " + run.id + " plan " + run.plan);
            if (was == null) out.add(what + " " + run.id + " started or found in progress" + (run.state == null ? "" : ", state " + run.state));
            else if (!was.id.equals(run.id)) out.add(what + " " + run.id + " started (replaces " + was.id + ")");
            else if (!String.valueOf(was.state).equals(String.valueOf(run.state))) out.add(what + " " + run.id + " state " + was.state + " -> " + run.state);
            else if (!was.step.equals(run.step)) out.add(what + " " + run.id + " step " + was.step + " -> " + run.step);
            else {
                run.since = was.since;
                run.told = was.told;
            }
        });
        return out;
    }

    /** Operations still running whose step has not moved for long while somebody is online; each is told once. */
    public List<String> stuck(long now, boolean somebody) {
        List<String> out = new ArrayList<>();
        // time with nobody online, or with the game closed or paused, does not count
        long away = lastLook == 0 ? 0 : somebody && now - lastLook < 60_000 ? 0 : now - lastLook;
        lastLook = now;
        runs.forEach((k, r) -> {
            r.since = Math.min(now, r.since + away);
            if (r.told || now - r.since < STUCK_MS || r.state != null && !r.state.equals("run") && !r.state.equals("fight")) return;
            r.told = true;
            out.add(r.what + " " + r.id + " has stayed on step " + r.step + " for " + (now - r.since) / 60_000 + " min with players online");
        });
        return out;
    }

    public List<String> running() {
        return runs.entrySet().stream().filter(e -> e.getValue().state == null || !OVER.contains(e.getValue().state))
            .map(e -> e.getValue().what + " " + e.getValue().id + (e.getValue().state == null ? "" : ", state " + e.getValue().state) + (e.getValue().step.equals("?") ? "" : " (step " + e.getValue().step + ")")).sorted().toList();
    }

    /** Forgets everything: another world is opened. */
    public void reset() {
        runs.clear();
        values.clear();
        seen.clear();
        lastLook = 0;
    }

    private void value(List<String> out, String key, String now, String label) {
        String before = values.put(key, now);
        if (before != null && !before.equals(now)) out.add(label + before + " -> " + now);
    }

    private static Run read(Map<?, ?> m, String what, String of, boolean many, long now) {
        Run run = new Run();
        run.what = what;
        run.many = many;
        String num = first(m, NUMBERS), kind = first(m, KINDS), land = first(m, LANDS);
        run.id = many ? num : first(m, IDS);
        if (many && !kind.equals("?") && !kind.equals(num)) run.id += " " + kind;
        if (!land.equals("?")) run.id += " " + land;
        if (!of.isEmpty() && !of.equals(num)) run.id += " " + of;
        run.state = m.get("state") == null ? null : text(m.get("state"));
        run.step = first(m, STEPS);
        run.plan = m.get("plan") instanceof String s ? plain(s) : "";
        if (!run.plan.isEmpty() && m.get("paid") instanceof Map<?, ?> paid) {
            var price = new ArrayList<String>();
            paid.forEach((k, v) -> { if (v instanceof Number && !plain(String.valueOf(k)).isEmpty()) price.add(k + " " + text(v)); });
            if (!price.isEmpty()) run.plan += ", paid " + String.join(", ", price);
        }
        run.since = now;
        return run;
    }

    /** A name that can be written: a House or a word, never a player's identifier. */
    private static String plain(String s) {
        return s.matches("[a-z_]{1,24}") ? s : "";
    }

    private static String first(Map<?, ?> m, String[] keys) {
        for (String k : keys) {
            Object v = m.get(k);
            if (v instanceof String s && (s.isEmpty() || s.matches("[0-9a-fA-F-]{32,36}"))) continue;
            if (v instanceof String || v instanceof Number) return text(v);
        }
        return "?";
    }

    private static String text(Object v) {
        if (v instanceof Double d && d == Math.rint(d)) return Long.toString(d.longValue());
        return String.valueOf(v);
    }
}
