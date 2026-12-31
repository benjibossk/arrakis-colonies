package fr.dune.pillards.journal;

import java.util.ArrayList;
import java.util.HashMap;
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
    private static final String[] RUNS = {"run", "op", "battle", "siege"};
    private static final String[] IDS = {"id", "kind", "type", "key", "target", "way"};
    private static final String[] STEPS = {"step", "stage", "phase", "wave", "i"};

    private static final class Run {
        String id, state, step;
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
        for (String field : RUNS) {
            String k = key + "." + field;
            Run was = runs.get(k);
            String what = name + (field.equals("run") ? "" : " " + field);
            if (!(doc.get(field) instanceof Map<?, ?> m)) {
                if (was == null) continue;
                runs.remove(k);
                boolean unfinished = was.state == null || was.state.equals("run");
                out.add(what + " " + was.id + " closed" + (unfinished ? " without a final state (stopped, abandoned or failed to end)" : " (" + was.state + ")"));
                continue;
            }
            Run run = new Run();
            run.id = first(m, IDS);
            run.state = m.get("state") == null ? null : text(m.get("state"));
            run.step = first(m, STEPS);
            run.since = now;
            if (was == null) out.add(what + " " + run.id + " started or found in progress" + (run.state == null ? "" : ", state " + run.state));
            else if (!was.id.equals(run.id)) out.add(what + " " + run.id + " started (replaces " + was.id + ")");
            else if (!String.valueOf(was.state).equals(String.valueOf(run.state))) out.add(what + " " + run.id + " state " + was.state + " -> " + run.state);
            else if (!was.step.equals(run.step)) out.add(what + " " + run.id + " step " + was.step + " -> " + run.step);
            else {
                run.since = was.since;
                run.told = was.told;
            }
            runs.put(k, run);
        }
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
            if (r.told || now - r.since < STUCK_MS || r.state != null && !r.state.equals("run")) return;
            r.told = true;
            out.add(k + " " + r.id + " has stayed on step " + r.step + " for " + (now - r.since) / 60_000 + " min with players online");
        });
        return out;
    }

    public List<String> running() {
        return runs.entrySet().stream().filter(e -> e.getValue().state == null || e.getValue().state.equals("run"))
            .map(e -> e.getKey() + " " + e.getValue().id + " (step " + e.getValue().step + ")").sorted().toList();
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

    private static String first(Map<?, ?> m, String[] keys) {
        for (String k : keys) {
            Object v = m.get(k);
            if (v instanceof String || v instanceof Number) return text(v);
        }
        return "?";
    }

    private static String text(Object v) {
        if (v instanceof Double d && d == Math.rint(d)) return Long.toString(d.longValue());
        return String.valueOf(v);
    }
}
