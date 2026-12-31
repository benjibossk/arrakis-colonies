package fr.dune.pillards.journal;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * The play log: one readable file per game session in logs/arrakis/ (docs/PLAY_LOG.md). Plain Java on purpose, so that
 * tools/test_play_log.js can run it without Minecraft. Nothing here sends anything anywhere.
 *
 * <p>The whole file is rewritten from memory (summary on top), so a crash loses at most the last few seconds. Every text
 * goes through {@link #clean} before it is kept: no player name, address, personal folder or secret.
 */
public final class PlayLog {
    static final int KEEP_FILES = 10;
    static final int MAX_BYTES = 400_000;
    static final int FIRST_EVENTS = 150, LAST_EVENTS = 1500;
    static final int MAX_PROBLEMS = 80, MAX_OTHERS = 40, CONTEXT = 8, DETAIL = 10, LINE = 400, ALIKE = 40;
    private static final String PREFIX = "session-", SUFFIX = ".log";
    private static final DateTimeFormatter FILE_TIME = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss");
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm:ss");
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    private static final class Problem {
        String title, whole, level, source, first, last;
        final List<String> detail = new ArrayList<>(), before = new ArrayList<>();
        int count;
        boolean ours, alike;
    }

    private final Path gameDir, dir, file;
    private final Supplier<LocalDateTime> clock;
    private final LocalDateTime start;
    private final Map<String, String> header = new LinkedHashMap<>();
    private final Map<String, String> sections = new LinkedHashMap<>();
    private final List<String> notes = new ArrayList<>();
    private final List<String> first = new ArrayList<>();
    private final java.util.ArrayDeque<String> last = new java.util.ArrayDeque<>();
    private final Map<String, Problem> problems = new LinkedHashMap<>();
    // lower-case name -> number of the player, 0 until the name is met
    private final Map<String, Integer> names = new LinkedHashMap<>();
    private Pattern namePattern;
    private int players, dropped, unlisted, repeats;
    private String lastKey = "", lastEvent = "none", status = "RUNNING";
    private Problem latest;
    private boolean dirty = true;

    public PlayLog(Path gameDir, Supplier<LocalDateTime> clock) throws IOException {
        this.gameDir = gameDir.toAbsolutePath().normalize();
        this.clock = clock;
        this.start = clock.get();
        this.dir = this.gameDir.resolve("logs").resolve("arrakis");
        Files.createDirectories(dir);
        List<Path> old = sessions();
        Path f = dir.resolve(PREFIX + FILE_TIME.format(start) + SUFFIX);
        for (int n = 2; Files.exists(f); n++) f = dir.resolve(PREFIX + FILE_TIME.format(start) + "-" + n + SUFFIX);
        this.file = f;
        knownNames(this.gameDir.resolve("usercache.json"));
        if (!old.isEmpty()) previous(old.get(old.size() - 1));
        for (int i = 0; i <= old.size() - KEEP_FILES; i++) Files.deleteIfExists(old.get(i));
    }

    public Path file() { return file; }

    private List<Path> sessions() throws IOException {
        try (Stream<Path> s = Files.list(dir)) {
            return new ArrayList<>(s.filter(p -> p.getFileName().toString().startsWith(PREFIX) && p.getFileName().toString().endsWith(SUFFIX))
                .sorted(Comparator.comparingLong((Path p) -> p.toFile().lastModified()).thenComparing(p -> p.getFileName().toString())).toList());
        }
    }

    // ---------- the session before ----------

    private void previous(Path before) {
        try {
            String state = "", event = "";
            for (String l : Files.readAllLines(before, StandardCharsets.UTF_8)) {
                if (state.isEmpty() && l.startsWith("Status: ")) state = l.substring(8);
                if (event.isEmpty() && l.startsWith("Last event: ")) event = l.substring(12);
                if (!state.isEmpty() && !event.isEmpty()) break;
            }
            if (state.startsWith("RUNNING"))
                notes.add("THE PREVIOUS SESSION DID NOT STOP CLEANLY (" + before.getFileName() + "). Its last event: " + clean(event));
            else if (state.startsWith("CRASHED"))
                notes.add("The previous session ended in a crash (" + before.getFileName() + "). Its last event: " + clean(event));
            if (state.startsWith("RUNNING") || state.startsWith("CRASHED")) crashReport(before);
        } catch (IOException | RuntimeException e) {
            notes.add("The previous log could not be read.");
        }
    }

    /** The description and first exception of a crash report written during or after the previous session. */
    private void crashReport(Path before) throws IOException {
        Path reports = gameDir.resolve("crash-reports");
        if (!Files.isDirectory(reports)) return;
        String n = before.getFileName().toString();
        long since = LocalDateTime.parse(n.substring(PREFIX.length(), PREFIX.length() + 15), FILE_TIME)
            .atZone(java.time.ZoneId.systemDefault()).toInstant().toEpochMilli();
        Path newest;
        try (Stream<Path> s = Files.list(reports)) {
            newest = s.filter(p -> p.toString().endsWith(".txt") && p.toFile().lastModified() >= since)
                .max(Comparator.comparingLong((Path p) -> p.toFile().lastModified())).orElse(null);
        }
        if (newest == null) return;
        notes.add("Crash report: crash-reports/" + clean(newest.getFileName().toString()));
        List<String> lines = Files.readAllLines(newest, StandardCharsets.ISO_8859_1);
        for (int i = 0; i < Math.min(lines.size(), 200); i++) {
            if (!lines.get(i).startsWith("Description: ")) continue;
            notes.add("  " + clean(lines.get(i)));
            int kept = 0;
            for (int j = i + 1; j < lines.size() && kept < 8; j++) {
                String l = lines.get(j);
                if (l.startsWith("A detailed walkthrough")) break;
                if (l.isBlank()) continue;
                notes.add("    " + clean(l.strip()));
                kept++;
            }
            break;
        }
    }

    // ---------- privacy ----------

    private static final Pattern PROFILE = Pattern.compile("(GameProfile(?:@\\w+)?\\[[^\\]]*?name=)[A-Za-z0-9_]{1,16}");
    private static final Pattern UUIDS = Pattern.compile("\\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\\b");
    private static final Pattern EMAIL = Pattern.compile("[\\w.+-]+@[\\w-]+\\.[A-Za-z]{2,}");
    private static final Pattern URL_QUERY = Pattern.compile("(https?://[^\\s?#\"']+)[?#][^\\s\"']*");
    private static final Pattern WEBHOOK = Pattern.compile("(?i)(/api/webhooks/)[^\\s\"']+");
    private static final Pattern SECRET = Pattern.compile("(?i)((?:\\b(?:access[_-]?token|token|password|passwd|secret|session(?:[_ ]?id)?|api[_-]?key)[\"']?\\s*[=:]\\s*|--accessToken\\s+)(?:token:)?)[^\\s,;\"'\\]}]{6,}");
    private static final Pattern BLOB = Pattern.compile("eyJ[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+|\\b(?=[A-Za-z0-9+_-]{0,200}?\\d)(?=[A-Za-z0-9+_-]{0,200}?[a-z])(?=[A-Za-z0-9+_-]{0,200}?[A-Z])[A-Za-z0-9+_-]{32,}");
    private static final Pattern IPV4 = Pattern.compile("(?:[\\w.-]+/)?(?<![\\d.])(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)(?![\\d.])(?::\\d{1,5})?");
    private static final Pattern IPV6 = Pattern.compile("(?<![\\w:])(?:(?:[0-9a-fA-F]{1,4}:){4,7}[0-9a-fA-F]{1,4}|(?:[0-9a-fA-F]{1,4}:){1,6}:(?:[0-9a-fA-F]{1,4}(?::[0-9a-fA-F]{1,4}){0,5})?|::(?:[0-9a-fA-F]{1,4}:){0,5}[0-9a-fA-F]{1,4})(?:%\\w+)?(?![\\w:])");
    private static final Pattern HOST = Pattern.compile("(?i)\\b(connect(?:ing)? (?:to )?|unknown host:? |UnknownHostException: )[\\w.-]+\\.[a-z]{2,}(?::\\d+)?");
    private static final Pattern HOME = Pattern.compile("(?i)([\\\\/](?:users|home)[\\\\/])[^\\\\/\\r\\n\"':;]+");
    private static final Pattern WINDOWS_PATH = Pattern.compile("(?:file:/{1,3})?(?<![A-Za-z])[A-Za-z]:[\\\\/](?:[^\\\\/:*?\"<>|\\r\\n]*[\\\\/])*");
    private static final Pattern UNIX_PATH = Pattern.compile("(?<![\\w<>.:/-])/(?:home|Users|root|mnt|media|srv|opt|var|tmp|data|private|Volumes)/(?:[^/:\"'<>|\\r\\n]*/)*");
    private static final Pattern NAS_PATH = Pattern.compile("\\\\\\\\[\\w.$-]+\\\\(?:[^\\\\/:*?\"<>|\\r\\n]*\\\\)*");
    private static final Pattern COMMAND = Pattern.compile("(?i)(command(?: exception)?:\\s*/?\\S+)\\s.*");

    /** Removes everything that says who plays or where the game is installed. */
    public synchronized String clean(String s) {
        if (s == null) return "";
        if (s.length() > 2000) s = s.substring(0, 2000);
        String game = gameDir.toString();
        s = s.replace(game, "<game>").replace(game.replace('\\', '/'), "<game>");
        s = COMMAND.matcher(s).replaceAll("$1 <...>");
        s = PROFILE.matcher(s).replaceAll("$1<name>");
        s = EMAIL.matcher(s).replaceAll("<email>");
        s = WEBHOOK.matcher(s).replaceAll("$1<secret>");
        s = URL_QUERY.matcher(s).replaceAll("$1");
        s = SECRET.matcher(s).replaceAll("$1<secret>");
        s = UUIDS.matcher(s).replaceAll("<uuid>");
        s = HOME.matcher(s).replaceAll("$1<user>");
        s = NAS_PATH.matcher(s).replaceAll("<path>/");
        s = WINDOWS_PATH.matcher(s).replaceAll("<path>/");
        s = UNIX_PATH.matcher(s).replaceAll("<path>/");
        s = BLOB.matcher(s).replaceAll("<secret>");
        s = IPV4.matcher(s).replaceAll("<ip>");
        s = IPV6.matcher(s).replaceAll("<ip>");
        s = HOST.matcher(s).replaceAll("$1<host>");
        s = names(s);
        return s.length() > LINE ? s.substring(0, LINE) + "..." : s;
    }

    private String names(String s) {
        if (namePattern == null) return s;
        Matcher m = namePattern.matcher(s);
        if (!m.find()) return s;
        StringBuilder out = new StringBuilder();
        do {
            String key = m.group().toLowerCase(java.util.Locale.ROOT);
            int n = names.getOrDefault(key, 0);
            if (n == 0) names.put(key, n = ++players);
            m.appendReplacement(out, "player " + n);
        } while (m.find());
        return m.appendTail(out).toString();
    }

    /** A name that must never be written. What was already kept is cleaned again. */
    public synchronized void addName(String name) {
        if (name == null || !name.matches("[A-Za-z0-9_]{3,16}") || name.equalsIgnoreCase("player")) return;
        String key = name.toLowerCase(java.util.Locale.ROOT);
        if (names.containsKey(key)) return;
        names.put(key, 0);
        compileNames();
        first.replaceAll(this::names);
        List<String> l = last.stream().map(this::names).toList();
        last.clear();
        last.addAll(l);
        notes.replaceAll(this::names);
        lastEvent = names(lastEvent);
        sections.replaceAll((k, v) -> names(v));
        for (Problem p : problems.values()) {
            p.title = names(p.title);
            p.detail.replaceAll(this::names);
            p.before.replaceAll(this::names);
        }
    }

    private void compileNames() {
        List<String> all = new ArrayList<>(names.keySet());
        all.sort(Comparator.comparingInt(String::length).reversed());
        namePattern = Pattern.compile("(?i)(?<![A-Za-z0-9_])(?:" + String.join("|", all) + ")(?![A-Za-z0-9_])");
    }

    /** "player N" for a name, the same for the whole session. */
    public synchronized String player(String name) {
        addName(name);
        return name == null ? "?" : names(name);
    }

    private void knownNames(Path usercache) {
        try {
            if (!Files.isRegularFile(usercache)) return;
            Matcher m = Pattern.compile("\"name\"\\s*:\\s*\"([A-Za-z0-9_]{3,16})\"").matcher(Files.readString(usercache));
            while (m.find()) names.put(m.group(1).toLowerCase(java.util.Locale.ROOT), 0);
            names.remove("player");
            if (!names.isEmpty()) compileNames();
        } catch (IOException | RuntimeException ignored) {
            // the names are added again as the players join
        }
    }

    // ---------- what happens ----------

    public synchronized void header(String key, String value) {
        header.put(key, clean(value));
        dirty = true;
    }

    /** A block of several lines that is replaced as a whole (the lots, the scripts at load). */
    public synchronized void section(String title, String text) {
        StringBuilder b = new StringBuilder();
        text.lines().limit(200).forEach(l -> b.append(clean(l)).append('\n'));
        if (!b.toString().equals(sections.put(title, b.toString()))) dirty = true;
    }

    /** One line of the story of the session; player and where may be null. */
    public synchronized void event(String player, String where, String text) {
        String body = (player == null ? "" : player(player) + " ") + clean(text) + (where == null ? "" : "  [" + where + "]");
        dirty = true;
        if (body.equals(lastKey) && !last.isEmpty()) {
            String prev = last.pollLast();
            repeats++;
            last.add(prev.replaceAll("  \\(x\\d+\\)$", "") + "  (x" + (repeats + 1) + ")");
            return;
        }
        lastKey = body;
        repeats = 0;
        String line = TIME.format(clock.get()) + "  " + body;
        lastEvent = line;
        if (first.size() < FIRST_EVENTS) first.add(line);
        last.add(line);
        if (last.size() > LAST_EVENTS) {
            last.pollFirst();
            dropped++;
        }
    }

    private static final Pattern DIGITS = Pattern.compile("\\d+");

    /**
     * An error or a warning. Lines that only continue the one before (stack lines) are added to it.
     * Returns true when it is a kind not seen before.
     */
    public synchronized boolean problem(String level, String source, String message, List<String> trace) {
        if (message == null) message = "";
        String head = message.lines().findFirst().orElse("");
        if (latest != null && source.equals(latest.source) && (head.startsWith("\u2026") || head.startsWith(" ") || head.startsWith("\t") || head.startsWith("at "))) {
            if (latest.count == 1 && latest.detail.size() < DETAIL) latest.detail.add(clean(head.strip()));
            return false;
        }
        boolean ours = ours(source) || ours(message) || trace.stream().anyMatch(PlayLog::ours);
        String title = clean(head);
        String cause = trace.isEmpty() ? "" : clean(trace.get(0));
        String key = level + "|" + source + "|" + DIGITS.matcher(title + "|" + cause).replaceAll("#");
        // another mod can say the same thing of 300 blocks: one entry, or it hides all the others
        if (!ours) key = level + "|" + source + "|" + title.substring(0, Math.min(ALIKE, title.length()));
        String now = TIME.format(clock.get());
        dirty = true;
        Problem p = problems.get(key);
        boolean fresh = p == null;
        if (fresh) {
            long same = problems.values().stream().filter(q -> q.ours == ours).count();
            if (same >= (ours ? MAX_PROBLEMS : MAX_OTHERS)) {
                unlisted++;
                latest = null;
                return false;
            }
            p = new Problem();
            p.title = title;
            p.level = level;
            p.source = source;
            p.first = now;
            p.ours = ours;
            p.whole = title;
            if (ours) {
                for (String l : message.lines().skip(1).limit(4).toList()) p.detail.add(clean(l.strip()));
                for (String t : trace) if (p.detail.size() < DETAIL) p.detail.add(clean(t.strip()));
                List<String> all = new ArrayList<>(last);
                p.before.addAll(all.subList(Math.max(0, all.size() - CONTEXT), all.size()));
            } else if (!cause.isEmpty()) p.detail.add(cause);
            problems.put(key, p);
        }
        p.count++;
        if (!ours && !p.alike && !title.equals(p.whole)) {
            p.alike = true;
            p.detail.add("(and others that begin the same way)");
        }
        p.last = now;
        latest = p;
        return fresh;
    }

    private static boolean ours(String s) {
        return s != null && (s.contains("KubeJS") || s.contains("fr.dune") || s.contains("dune_") || s.contains("dune:") || s.contains("[dune]"));
    }

    // ---------- the file ----------

    public synchronized void status(String s) {
        status = s;
        dirty = true;
    }

    public synchronized String status() { return status; }

    synchronized String render() {
        LocalDateTime now = clock.get();
        Duration d = Duration.between(start, now);
        StringBuilder b = new StringBuilder();
        b.append("ARRAKIS COLONIES PLAY LOG (docs/PLAY_LOG.md). Holds no player name, address or personal folder.\n");
        b.append("Status: ").append(status).append('\n');
        b.append("Started: ").append(DATE.format(start)).append("   written: ").append(DATE.format(now))
            .append("   duration: ").append(d.toHours()).append("h").append(String.format("%02d", d.toMinutesPart()))
            .append("m").append(String.format("%02d", d.toSecondsPart())).append("s\n");
        b.append("Last event: ").append(lastEvent).append('\n');
        notes.forEach(n -> b.append(n).append('\n'));
        b.append("\n== Game ==\n");
        header.forEach((k, v) -> b.append(k).append(": ").append(v).append('\n'));
        sections.forEach((k, v) -> b.append("\n== ").append(k).append(" ==\n").append(v));
        List<Problem> ranked = problems.values().stream().sorted(Comparator.comparingInt((Problem p) -> p.count).reversed()).toList();
        List<Problem> mine = ranked.stream().filter(p -> p.ours).toList();
        b.append("\n== Problems of the pack, by number (").append(mine.size()).append(" kinds) ==\n");
        if (mine.isEmpty()) b.append("none\n");
        for (Problem p : mine) {
            if (b.length() > MAX_BYTES / 2) {
                b.append("(more kinds are not written: the file is full)\n");
                break;
            }
            b.append(p.count).append("x ").append(p.level).append(" [").append(p.source).append("] ").append(p.title)
                .append("\n    first ").append(p.first).append(", last ").append(p.last).append('\n');
            p.detail.forEach(l -> b.append("    | ").append(l).append('\n'));
            if (!p.before.isEmpty()) b.append("    before the first time:\n");
            p.before.forEach(l -> b.append("      ").append(l).append('\n'));
        }
        List<Problem> others = ranked.stream().filter(p -> !p.ours).toList();
        b.append("\n== Errors of the game and of other mods (").append(others.size()).append(" kinds) ==\n");
        if (others.isEmpty()) b.append("none\n");
        for (Problem p : others) {
            if (b.length() > MAX_BYTES * 3 / 4) break;
            b.append(p.count).append("x ").append(p.level).append(" [").append(p.source).append("] ").append(p.title).append('\n');
            p.detail.forEach(l -> b.append("    | ").append(l).append('\n'));
        }
        if (unlisted > 0) b.append(unlisted).append(" more messages of further kinds were not listed\n");
        b.append("\n== Timeline ==\n");
        List<String> lines = new ArrayList<>(last);
        if (dropped > 0) {
            // the first ones may still be among the last ones: only those that left are written here
            first.subList(0, Math.min(first.size(), dropped)).forEach(l -> b.append(l).append('\n'));
            if (dropped > first.size()) b.append("... events left out here ...\n");
        }
        int room = MAX_BYTES - bytes(b) - 100, from = lines.size();
        while (from > 0 && room - bytes(lines.get(from - 1)) - 1 >= 0) room -= bytes(lines.get(--from)) + 1;
        if (from > 0) b.append("... ").append(from).append(" older events left out, the file is full ...\n");
        lines.subList(from, lines.size()).forEach(l -> b.append(l).append('\n'));
        return b.toString();
    }

    private static int bytes(CharSequence s) {
        return s.toString().getBytes(StandardCharsets.UTF_8).length;
    }

    private final Object writing = new Object();

    /** Writes the file if something changed. The text is built under the lock, written outside it. */
    public void flush() throws IOException {
        synchronized (writing) {
            String text;
            synchronized (this) {
                if (!dirty) return;
                text = render();
                dirty = false;
            }
            Path tmp = file.resolveSibling(file.getFileName() + ".tmp");
            Files.writeString(tmp, text, StandardCharsets.UTF_8);
            try {
                Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
            } catch (IOException busy) {   // the player has the file open
                Files.writeString(file, text, StandardCharsets.UTF_8);
                Files.deleteIfExists(tmp);
            }
        }
    }

    /** Marks the file to be written again even if nothing happened, so that "written" and the duration move on. */
    public synchronized void touch() { dirty = true; }
}
