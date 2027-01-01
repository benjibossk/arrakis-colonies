import fr.dune.pillards.journal.Lag;
import fr.dune.pillards.journal.PlayLog;
import fr.dune.pillards.journal.Watch;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/** Run by tools/test_play_log.js on the plain Java part of the play log. Leaves a session file in the folder given. */
public class PlayLogCheck {
    static LocalDateTime now = LocalDateTime.of(2026, 12, 31, 20, 0, 0);

    static void check(boolean ok, String what) {
        if (!ok) throw new AssertionError(what);
    }

    static String read(PlayLog l) throws Exception {
        l.flush();
        return Files.readString(l.file(), StandardCharsets.UTF_8);
    }

    static PlayLog open(Path game) throws Exception {
        return new PlayLog(game, () -> now);
    }

    public static void main(String[] args) throws Exception {
        Path game = Path.of(args[0]);
        Path clean = Files.createTempDirectory(game, "clean");
        Files.writeString(clean.resolve("usercache.json"), "[{\"name\":\"OfflineBob\",\"uuid\":\"x\"}]");
        privacy(open(clean), clean);
        caps(Files.createTempDirectory(game, "caps"));
        unclean(Files.createTempDirectory(game, "unclean"));
        watch();
        lag();
        sample(game);
    }

    static void privacy(PlayLog l, Path game) {
        l.addName("Benji_42");
        String[][] cases = {
            {"Failed to save C:\\Users\\Jean Dupont\\curseforge\\Instances\\Arrakis\\saves\\w\\level.dat", "Jean|Dupont|C:"},
            {"open D:/Jeux de marc/inst/config/a.toml failed", "marc|D:/"},
            {"java.io.IOException: /home/marie/srv/world/x.mca", "marie"},
            {"/Users/paul/Library/x not found", "paul"},
            {"\\\\nas-de-luc\\partage\\jeux\\a.jar is locked", "luc|partage"},
            {"Connection refused: play.exemple.fr/203.0.113.7:25565", "203\\.0|exemple"},
            {"client 2001:db8:85a3::8a2e:370:7334 and fe80::1%eth0 lost", "2001|db8|fe80"},
            {"--accessToken eyJhbGciOi.eyJzdWIiOi.c2lnbmF0dXJl and password=hunter2222 token: abcdef123456", "eyJ|hunter|abcdef"},
            {"GET https://x.example/api/webhooks/123/SeCrEt_ToKeN?wait=true", "SeCrEt|wait="},
            {"mail jean.dupont@exemple.fr uuid 069a79f4-44e9-4726-a5be-fca90e38aaf5", "dupont|069a79f4"},
            {"GameProfile@1f[id=1,name=Stranger99,properties={}] disconnected", "Stranger99"},
            {"Benji_42 broke it, so did benji_42 and OfflineBob", "(?i)benji|OfflineBob"},
            {"Command exception: /msg someone my secret words", "secret words|someone"},
        };
        for (String[] c : cases) {
            String out = l.clean(c[0]);
            check(!java.util.regex.Pattern.compile(c[1]).matcher(out).find(), "leaks: " + c[0] + " -> " + out);
        }
        check(l.clean(game.toAbsolutePath() + "/logs/latest.log").startsWith("<game>"), "the game folder");
        String kept = "dune_raid.js#183: Error in 'ServerEvents.tick' at fr.dune.pillards.Tirs.son(Tirs.java:12) dune:arrakis 10 64 -20 at 12:30:45 session stopped";
        check(l.clean(kept).equals(kept), "too eager: " + l.clean(kept));
        // a name learnt later is removed from what was already kept
        l.event(null, null, "LateComer77 did something");
        l.problem("ERROR", "KubeJS Server", "no item for LateComer77", List.of());
        l.addName("LateComer77");
        try {
            check(!read(l).contains("LateComer77"), "late name");
        } catch (Exception e) {
            throw new AssertionError(e);
        }
    }

    static void caps(Path game) throws Exception {
        PlayLog l = open(game);
        for (int i = 0; i < 5000; i++) l.problem("ERROR", "KubeJS Server", "dune_x.js#3: broken value " + i, List.of("java.lang.Error: " + i));
        String text = read(l);
        check(text.contains("5000x ERROR [KubeJS Server]"), "one kind, counted");
        check(text.indexOf("broken value") == text.lastIndexOf("broken value"), "written once");
        // one mod with the same error for 300 blocks must not hide the others
        PlayLog k = open(Files.createTempDirectory(game, "alike"));
        for (int i = 0; i < 300; i++) k.problem("ERROR", "LootDataType", "Couldn't parse element ResourceKey[minecraft:loot_table]:railways:blocks/track_" + "abcdefghij".charAt(i % 10) + "abcdefghij".charAt(i / 10 % 10) + "abc".charAt(i / 100), List.of());
        k.problem("ERROR", "Other", "the one that matters", List.of());
        String alike = read(k);
        check(alike.contains("300x ERROR [LootDataType]") && alike.contains("(and others that begin the same way)") && alike.contains("the one that matters"), "alike: " + alike);
        for (int i = 0; i < 1000; i++) l.problem("ERROR", "Other", "kind " + "abcdefghij".charAt(i % 10) + "abcdefghij".charAt(i / 10 % 10) + "abcdefghij".charAt(i / 100), List.of());
        for (int i = 0; i < 20000; i++) l.event("Steve", "dune:arrakis 1 2 3", "event " + i + " " + "é".repeat(200));
        for (int i = 0; i < 50; i++) l.event(null, null, "same thing");
        text = read(l);
        check(text.getBytes(StandardCharsets.UTF_8).length <= 400_000, "size " + text.getBytes(StandardCharsets.UTF_8).length);
        check(text.contains("same thing  (x50)") && text.contains("event 19999 ") && text.contains("event 0 "), "first and last events");
        check(text.contains("player 1 ") && !text.contains("Steve"), "numbered player");
        // a little over the limit: the first events are still among the last ones
        Path little = Files.createTempDirectory(game, "little");
        PlayLog m = open(little);
        for (int i = 0; i < 1510; i++) m.event(null, null, "step " + i + " of the evening");
        String story = read(m);
        story = story.substring(story.indexOf("== Timeline =="));
        for (int i : new int[] {0, 9, 10, 149, 150, 1509}) {
            String one = "step " + i + " of";
            check(story.contains(one) && story.indexOf(one) == story.lastIndexOf(one), "written once: " + one);
        }
        for (int i = 0; i < 15; i++) {
            now = now.plusMinutes(1);
            open(game).flush();
        }
        try (var s = Files.list(game.resolve("logs/arrakis"))) {
            check(s.count() == 10, "ten files are kept");
        }
    }

    static void unclean(Path game) throws Exception {
        PlayLog a = open(game);
        a.event(null, null, "the last thing done");
        a.flush();
        Files.createDirectories(game.resolve("crash-reports"));
        Files.writeString(game.resolve("crash-reports/crash-x-server.txt"), "---- Minecraft Crash Report ----\n\nDescription: Ticking entity\n\njava.lang.NullPointerException: boom\n\tat fr.dune.X.y(X.java:1)\n\nA detailed walkthrough\n");
        now = LocalDateTime.of(2026, 12, 31, 20, 0, 0).plusHours(1);
        // the clock here is pretended: date the report on it, or the test depends on the hour it runs at
        Files.setLastModifiedTime(game.resolve("crash-reports/crash-x-server.txt"),
            java.nio.file.attribute.FileTime.from(now.atZone(java.time.ZoneId.systemDefault()).toInstant()));
        PlayLog b = open(game);
        String text = read(b);
        check(text.contains("DID NOT STOP CLEANLY") && text.contains("the last thing done"), "unclean stop: " + text);
        check(text.contains("Description: Ticking entity") && text.contains("NullPointerException: boom"), "crash report: " + text);
        b.status("stopped cleanly");
        b.flush();
        now = now.plusHours(1);
        check(!read(open(game)).contains("DID NOT STOP"), "clean stop");
    }

    static void watch() {
        Watch w = new Watch();
        check(w.changed("dune_raid", "a") && !w.changed("dune_raid", "a"), "changed");
        check(w.document("dune_raid", Map.of("num", 1.0), 0).isEmpty(), "nothing running");
        check(w.document("dune_raid", Map.of("run", Map.of("id", "orders", "state", "run", "step", 0.0)), 1000).toString().contains("raid orders started"), "start");
        check(w.document("dune_raid", Map.of("run", Map.of("id", "orders", "state", "run", "step", 1.0)), 2000).toString().contains("step 0 -> 1"), "step");
        check(w.stuck(3000, true).isEmpty(), "not stuck yet");
        long t = 3000;
        int told = 0;
        // ten hours closed or alone do not count, forty minutes played do, and it is told once
        t += 36_000_000;
        check(w.stuck(t, false).isEmpty() && w.stuck(t + 10_000, true).isEmpty(), "away is not stuck");
        for (t += 10_000; t < 36_000_000 + 2_700_000; t += 10_000) told += w.stuck(t, true).size();
        check(told == 1, "stuck once: " + told);
        check(w.running().size() == 1, "running");
        check(w.document("dune_raid", Map.of(), t).toString().contains("closed without a final state"), "abnormal end");
        // one operation per House, lists of numbered ones, the front of the war
        String s = w.document("dune_lands", Map.of("ops", Map.of("atreides", Map.of("id", 3.0, "land", "arrakeen", "state", "plan"))), t).toString();
        check(s.contains("lands 3 arrakeen atreides started") && s.contains("state plan"), "ops " + s);
        s = w.document("dune_lands", Map.of("ops", Map.of("atreides", Map.of("id", 3.0, "land", "arrakeen", "state", "fight", "plan", "seize", "paid", Map.of("powder", 2.0)))), t).toString();
        check(s.contains("state plan -> fight") && s.contains("plan seize, paid powder 2"), "ops state " + s);
        s = w.document("dune_lands", Map.of("ops", Map.of(), "done", Map.of("atreides|arrakeen", Map.of("day", 4.0))), t).toString();
        check(s.contains("lands done: atreides arrakeen") && s.contains("closed (last state fight)") && !s.contains("without"), "ops end " + s);
        var fight = Map.of("ops", Map.of("atreides", Map.of("id", 4.0, "land", "basin", "state", "fight")), "done", Map.of());
        w.document("dune_lands", fight, t);
        check(w.running().toString().contains("lands 4 basin atreides, state fight") && !w.running().toString().contains("?"), "running " + w.running());
        s = w.document("dune_lands", Map.of("ops", Map.of(), "done", Map.of(), "lost", Map.of("atreides|basin", 4.0)), t).toString();
        check(s.contains("lands lost: atreides basin") && !s.contains("not noted"), "lost " + s);
        w.document("dune_lands", fight, t);
        s = w.document("dune_lands", Map.of("ops", Map.of(), "done", Map.of()), t).toString();
        check(s.contains("not noted as won"), "given up " + s);
        w.document("dune_outposts", Map.of("raid", Map.of("id", 1.0, "state", "told")), t);
        s = w.document("dune_outposts", Map.of("lost", Map.of("atreides|raid", "1:4")), t).toString();
        check(s.contains("outposts lost: atreides raid") && s.contains("closed (last state told)"), "post lost " + s);
        // the falls and the Junction keep no state: their end is what they write as they close
        w.document("dune_fall", Map.of("run", Map.of("ch", "a", "boxes", List.of())), t);
        s = w.document("dune_fall", Map.of("done", Map.of("arrakeen", 1.0)), t).toString();
        check(s.contains("fall done: arrakeen") && s.contains("fall a closed") && !s.contains("without"), "fall end " + s);
        w.document("dune_fall", Map.of("run", Map.of("ch", "c"), "done", Map.of("arrakeen", 1.0)), t);
        s = w.document("dune_fall", Map.of("done", Map.of("arrakeen", 1.0)), t).toString();
        check(s.contains("fall c closed without a final state"), "an old end does not hide a stop " + s);
        String who = "0f8fad5b-d9cb-469f-a165-70867728950e";
        var one = Map.of("num", 1.0, "id", "deep", "m", List.of(who), "i", 0.0);
        var two = Map.of("num", 2.0, "id", "deep", "m", List.of(who), "i", 0.0);
        w.document("dune_crossing", Map.of("runs", List.of(one, two)), t);
        s = w.document("dune_crossing", Map.of("runs", List.of(two)), t).toString();
        check(s.contains("crossing 1 deep closed") && !s.contains("crossing 2"), "the second keeps its number: " + s);
        s = w.document("dune_sortie", Map.of("runs", Map.of(who, Map.of("id", who, "kind", "scout"))), t).toString();
        check(s.contains("scout") && !s.contains(who), "no identifier of a player: " + s);
        s = w.document("dune_war", Map.of("front", Map.of("id", 4.0, "land", "carthag", "state", "open")), t).toString();
        check(s.contains("war front 4 carthag started"), "front " + s);
        check(w.document("dune_battle", Map.of("ops", Map.of("atreides", 2.0)), t).isEmpty(), "a count is not an operation");
        w.document("dune_lots", Map.of("did", Map.of()), t);
        check(w.document("dune_lots", Map.of("did", Map.of("belt", 1.0)), t).toString().contains("lot opened: belt"), "lot");
        w.document("dune_eras", Map.of("era", 1.0), t);
        check(w.document("dune_eras", Map.of("era", 2.0), t).toString().contains("1 -> 2"), "era");
    }

    static void lag() {
        Lag lag = new Lag();
        long t = 1;
        int low = 0, back = 0, stall = 0;
        for (int i = 0; i < 2000; i++) check(lag.tick(t += 50_000_000L, 10_000_000L) == null, "a good server says nothing");
        for (int i = 0; i < 500; i++) {
            Lag.Report r = lag.tick(t += 100_000_000L, 95_000_000L);
            if (r != null && r.kind() == Lag.Kind.LOW) low++;
        }
        for (int i = 0; i < 1000; i++) {
            Lag.Report r = lag.tick(t += 50_000_000L, 10_000_000L);
            if (r != null && r.kind() == Lag.Kind.BACK) back++;
        }
        if (lag.tick(t += 60_000_000_000L, 10_000_000L).kind() == Lag.Kind.STALL) stall++;
        check(low == 1 && back == 1 && stall == 1, "low " + low + " back " + back + " stall " + stall);
        // slow scripts: they run after the measured end of the tick, only the late ticks tell
        lag = new Lag();
        low = 0;
        for (int i = 0; i < 420; i++) {
            Lag.Report r = lag.tick(t += 95_000_000L, 4_000_000L);
            if (r != null && r.kind() == Lag.Kind.LOW && r.mspt() > 90) low++;
        }
        check(low == 1, "slow scripts " + low);
        // a player who opens the menu again and again in single player: holes between good ticks, not a slow server
        lag = new Lag();
        for (int i = 0; i < 3000; i++) check(lag.tick(t += i % 60 == 59 ? 4_000_000_000L : 50_000_000L, 10_000_000L) == null, "pauses are not slowness");
    }

    /** The file read by tools/read_play_log.py in the test, and shown as an example. */
    static void sample(Path game) throws Exception {
        now = LocalDateTime.of(2026, 12, 31, 21, 0, 0);
        PlayLog l = open(game);
        l.header("Pack", "0.1.1");
        l.header("Playing", "dedicated server");
        l.addName("Benji_42");
        l.event("Benji_42", "minecraft:overworld 12 70 -4", "joined (1 online)");
        now = now.plusSeconds(40);
        l.event("Benji_42", "dune:arrakis 100 64 200", "travelled minecraft:overworld -> dune:arrakis");
        now = now.plusSeconds(200);
        l.event(null, null, "raid orders started or found in progress, state run");
        for (int i = 0; i < 240; i++)
            l.problem("ERROR", "KubeJS Server", "dune_raid.js#88: Error in 'ServerEvents.tick': TypeError: Cannot read property \"x\" of null", List.of());
        l.problem("ERROR", "KubeJS Server", "  at script(server_scripts:dune_raid.js:88)", List.of());
        l.problem("ERROR", "Sable", "Failed to apply tag physics properties. Unknown block: copycats:copycat_catwalk", List.of());
        now = now.plusSeconds(30);
        l.event("Benji_42", "dune:arrakis 140 63 210", "died: mob by minecraft:husk");
        l.event(null, null, "raid orders closed without a final state (stopped, abandoned or failed to end)");
        l.status("stopped cleanly");
        l.flush();
        System.out.println(l.file());
    }
}
