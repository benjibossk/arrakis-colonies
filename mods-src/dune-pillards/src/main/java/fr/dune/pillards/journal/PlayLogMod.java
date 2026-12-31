package fr.dune.pillards.journal;

import com.google.gson.Gson;
import java.lang.reflect.Proxy;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import net.minecraft.SharedConstants;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.Entity;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.fml.ModList;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.loading.FMLEnvironment;
import net.neoforged.fml.loading.FMLLoader;
import net.neoforged.fml.loading.FMLPaths;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.entity.living.LivingDeathEvent;
import net.neoforged.neoforge.event.entity.player.AdvancementEvent;
import net.neoforged.neoforge.event.entity.player.PlayerEvent;
import net.neoforged.neoforge.event.server.ServerStartedEvent;
import net.neoforged.neoforge.event.server.ServerStoppedEvent;
import net.neoforged.neoforge.event.server.ServerStoppingEvent;
import net.neoforged.neoforge.event.tick.ServerTickEvent;
import org.apache.logging.log4j.Level;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.core.LogEvent;
import org.apache.logging.log4j.core.LoggerContext;
import org.apache.logging.log4j.core.appender.AbstractAppender;
import org.apache.logging.log4j.core.config.Property;

/**
 * Plugs the play log ({@link PlayLog}) into the game: both sides. Listens to the game's own events and to its log, and
 * takes from kubejs/server_scripts/dune_playlog.js the saved state of the scripts. A failure here never reaches the
 * game: every door is in a try, and after the first failure of the log itself it stays off.
 */
@Mod("dune_pillards")
public class PlayLogMod {
    private static volatile PlayLog log;
    private static volatile boolean serverRunning, crashed;
    private static final Watch WATCH = new Watch();
    private static final Lag LAG = new Lag();
    private static final Map<String, String> HOUSES = new HashMap<>();
    private static long tickStart;
    private static boolean quests;

    private interface Door {
        void run(PlayLog l) throws Exception;
    }

    /** The only way in. A call that fails closes the log for the session, after one line in latest.log. */
    private static void door(Door d) {
        PlayLog l = log;
        if (l == null) return;
        try {
            d.run(l);
        } catch (Throwable t) {
            log = null;
            com.mojang.logging.LogUtils.getLogger().info("The play log stops for this session: {}", t.toString());
        }
    }

    public PlayLogMod() {
        try {
            log = new PlayLog(FMLPaths.GAMEDIR.get(), LocalDateTime::now);
            start();
        } catch (Throwable t) {
            log = null;
            com.mojang.logging.LogUtils.getLogger().info("No play log this session: {}", t.toString());
        }
    }

    private void start() throws Exception {
        PlayLog l = log;
        l.addName(System.getProperty("user.name"));
        header(l);
        if (FMLEnvironment.dist == Dist.CLIENT) PlayLogClient.start();
        listen();
        var events = NeoForge.EVENT_BUS;
        events.addListener(PlayLogMod::started);
        events.addListener(PlayLogMod::stopping);
        events.addListener(PlayLogMod::stopped);
        events.addListener(PlayLogMod::joined);
        events.addListener(PlayLogMod::left);
        events.addListener(PlayLogMod::travelled);
        events.addListener(net.neoforged.bus.api.EventPriority.LOWEST, PlayLogMod::died);
        events.addListener(PlayLogMod::advanced);
        // first in, last out; KubeJS runs its tick scripts even later (end of tickServer), Lag sees those by the late ticks
        events.addListener(net.neoforged.bus.api.EventPriority.HIGHEST, PlayLogMod::tickBefore);
        events.addListener(net.neoforged.bus.api.EventPriority.LOWEST, PlayLogMod::tickAfter);
        l.event(null, null, "game started");
        l.flush();
        Thread writer = new Thread(() -> {
            for (int n = 1; log != null; n++) {
                try {
                    Thread.sleep(5000);
                } catch (InterruptedException e) {
                    return;
                }
                boolean alive = n % 12 == 0;
                door(x -> {
                    if (alive) x.touch();
                    x.flush();
                });
            }
        }, "Arrakis play log");
        writer.setDaemon(true);
        writer.setPriority(Thread.MIN_PRIORITY);
        writer.start();
        Runtime.getRuntime().addShutdownHook(new Thread(PlayLogMod::exit, "Arrakis play log end"));
    }

    private static void header(PlayLog l) {
        String pack = "unknown";
        try {
            pack = Files.readString(FMLPaths.GAMEDIR.get().resolve("kubejs/config/arrakis_version.txt"), StandardCharsets.UTF_8).strip();
        } catch (java.io.IOException e) {
            // not this pack, or an old copy of it
        }
        // versions are not cleaned: four numbers would read as an address
        l.header("Pack", pack);
        l.header("Minecraft", SharedConstants.getCurrentVersion().getName());
        l.header("NeoForge", FMLLoader.versionInfo().neoForgeVersion());
        l.header("Java", Runtime.version().feature() + " update " + Runtime.version().update() + ", memory " + Runtime.getRuntime().maxMemory() / (1 << 20) + " MB");
        l.header("Side", FMLEnvironment.dist == Dist.CLIENT ? "client (single player, or playing on a server)" : "dedicated server");
        List<String> mods = new ArrayList<>();
        for (var m : ModList.get().getMods()) {
            String id = m.getModId();
            if (id.startsWith("dune") || List.of("kubejs", "rhino", "minecolonies", "create", "ad_astra", "easy_npc", "ftbquests", "ftbteams",
                    "sable", "aeronautics", "createbigcannons", "curios", "chroniclecaravans").contains(id))
                mods.add(id + " " + m.getVersion());
        }
        mods.sort(null);
        l.header("Mods", ModList.get().getMods().size() + " in all; " + String.join(", ", mods));
    }

    // ---------- the game's own log: its errors, and ours ----------

    private static void listen() {
        var appender = new AbstractAppender("ArrakisPlayLog", null, null, true, Property.EMPTY_ARRAY) {
            @Override
            public void append(LogEvent e) {
                door(l -> logged(l, e));
            }
        };
        appender.start();
        LoggerContext context = (LoggerContext) LogManager.getContext(false);
        context.getConfiguration().getRootLogger().addAppender(appender, Level.WARN, null);
        context.updateLoggers();
    }

    private static void logged(PlayLog l, LogEvent e) throws java.io.IOException {
        String source = e.getLoggerName() == null ? "" : e.getLoggerName();
        if (source.isEmpty()) source = "game";
        String message = e.getMessage() == null ? "" : e.getMessage().getFormattedMessage();
        if (message == null) message = "";
        boolean error = e.getLevel().isMoreSpecificThan(Level.ERROR);
        // warnings are kept only when they name the pack
        if (!error && !message.contains("dune") && !message.contains("Dune") && !source.contains("dune")) return;
        List<String> trace = new ArrayList<>();
        Throwable t = e.getThrown();
        for (int depth = 0; t != null && depth < 4; depth++, t = t.getCause()) {
            trace.add((depth == 0 ? "" : "caused by ") + t.getClass().getName() + ": " + t.getMessage());
            int frames = 0;
            for (var f : t.getStackTrace()) {
                String at = f.toString();
                if (frames < 2 || at.contains("dune") && frames < 6) {
                    trace.add("  at " + at);
                    frames++;
                }
            }
        }
        boolean crash = e.getLevel() == Level.FATAL || message.startsWith("Encountered an unexpected exception")
            || message.startsWith("Unreported exception thrown") || message.startsWith("Exception ticking");
        boolean fresh = l.problem(error ? "ERROR" : "WARN", source.substring(source.lastIndexOf('.') + 1), message, trace);
        if (crash) {
            crashed = true;
            l.status("CRASHED (" + source.substring(source.lastIndexOf('.') + 1) + ": " + l.clean(message.lines().findFirst().orElse("")) + ")");
        }
        // the game may be about to die: written at once, the first time only
        if (crash && fresh) l.flush();
    }

    // ---------- the server ----------

    private static void started(ServerStartedEvent e) {
        door(l -> {
            serverRunning = true;
            WATCH.reset();
            LAG.reset();
            HOUSES.clear();
            MinecraftServer s = e.getServer();
            l.event(null, null, (s.isDedicatedServer() ? "dedicated server" : "single player world") + " started");
            l.header("Playing", s.isDedicatedServer() ? "dedicated server" : "single player (or opened to friends)");
            if (!quests) {
                quests = true;
                quests(l);
            }
            scriptErrors(l);
        });
    }

    /** What KubeJS itself wrote while loading: the errors of the scripts, even those from before this mod started. */
    private static void scriptErrors(PlayLog l) {
        StringBuilder b = new StringBuilder();
        for (String kind : List.of("startup", "server", "client")) {
            Path f = FMLPaths.GAMEDIR.get().resolve("logs/kubejs/" + kind + ".log");
            if (!Files.isRegularFile(f) || kind.equals("client") && FMLEnvironment.dist != Dist.CLIENT) continue;
            try (var lines = Files.lines(f, StandardCharsets.UTF_8)) {
                List<String> errors = lines.filter(x -> x.contains("[ERROR]")).limit(500).toList();
                b.append(kind).append(" scripts: ").append(errors.size()).append(" error lines\n");
                errors.stream().distinct().limit(8).forEach(x -> b.append("  ").append(x).append('\n'));
            } catch (java.io.IOException | java.io.UncheckedIOException unreadable) {
                b.append(kind).append(" scripts: log not readable\n");
            }
        }
        if (b.length() > 0) l.section("KubeJS scripts at the start of the world", b.toString());
    }

    private static void stopping(ServerStoppingEvent e) {
        door(l -> {
            List<String> running = WATCH.running();
            if (!running.isEmpty()) l.event(null, null, "still in progress at the stop: " + String.join("; ", running));
            l.event(null, null, "server stopping");
        });
    }

    private static void stopped(ServerStoppedEvent e) {
        door(l -> {
            serverRunning = false;
            l.event(null, null, "server stopped");
            if (e.getServer().isDedicatedServer() && !crashed) l.status("stopped cleanly");
            l.flush();
        });
    }

    /** The process ends: a closed window, Ctrl+C. A killed process writes nothing and stays RUNNING. */
    private static void exit() {
        // on Ctrl+C the server stops in another of these threads: it is given a moment
        for (int i = 0; serverRunning && i < 100 && !crashed; i++) {
            try {
                Thread.sleep(100);
            } catch (InterruptedException e) {
                break;
            }
        }
        door(l -> {
            if (l.status().equals("RUNNING"))
                l.status(serverRunning ? "stopped while the world was still running" : "stopped cleanly");
            l.flush();
        });
    }

    // ---------- the players ----------

    private static String where(Entity e) {
        return e.level().dimension().location() + " " + e.getBlockX() + " " + e.getBlockY() + " " + e.getBlockZ();
    }

    private static String nameOf(Entity e) {
        return e.getScoreboardName();
    }

    private static void joined(PlayerEvent.PlayerLoggedInEvent e) {
        door(l -> {
            if (e.getEntity() instanceof ServerPlayer p)
                l.event(nameOf(p), where(p), "joined (" + p.server.getPlayerCount() + " online)");
        });
    }

    private static void left(PlayerEvent.PlayerLoggedOutEvent e) {
        door(l -> {
            if (e.getEntity() instanceof ServerPlayer p) l.event(nameOf(p), where(p), "left");
        });
    }

    private static void travelled(PlayerEvent.PlayerChangedDimensionEvent e) {
        door(l -> {
            if (e.getEntity() instanceof ServerPlayer p)
                l.event(nameOf(p), where(p), "travelled " + e.getFrom().location() + " -> " + e.getTo().location());
        });
    }

    private static void died(LivingDeathEvent e) {
        door(l -> {
            if (!(e.getEntity() instanceof ServerPlayer p)) return;
            Entity by = e.getSource().getEntity();
            String killer = by == null ? "" : by instanceof ServerPlayer o ? " by " + l.player(nameOf(o))
                : " by " + net.minecraft.core.registries.BuiltInRegistries.ENTITY_TYPE.getKey(by.getType());
            l.event(nameOf(p), where(p), "died: " + e.getSource().getMsgId() + killer);
        });
    }

    private static void advanced(AdvancementEvent.AdvancementEarnEvent e) {
        door(l -> {
            var id = e.getAdvancement().id();
            if (e.getEntity() instanceof ServerPlayer p && id.getNamespace().startsWith("dune"))
                l.event(nameOf(p), where(p), "advancement " + id);
        });
    }

    // ---------- a slow server ----------

    private static void tickBefore(ServerTickEvent.Pre e) {
        tickStart = System.nanoTime();
    }

    private static void tickAfter(ServerTickEvent.Post e) {
        if (log == null) return;
        if (e.getServer().tickRateManager().tickrate() < 20) {
            // slowed down on purpose, with /tick rate
            LAG.reset();
            return;
        }
        long now = System.nanoTime();
        Lag.Report r = LAG.tick(now, now - tickStart);
        if (r != null) door(l -> slow(l, e.getServer(), r));
    }

    private static void slow(PlayLog l, MinecraftServer s, Lag.Report r) {
        if (r.kind() == Lag.Kind.STALL) {
            // in single player a paused game looks the same
            l.event(null, null, "the server did not tick for " + r.seconds() + " s (frozen, or game paused)");
            return;
        }
        String figures = String.format(java.util.Locale.ROOT, "%.1f TPS, %.0f ms per tick, %d players", r.tps(), r.mspt(), s.getPlayerCount());
        if (r.kind() == Lag.Kind.BACK) {
            l.event(null, null, "server fast again after " + r.seconds() + " s, lowest " + figures);
            return;
        }
        StringBuilder b = new StringBuilder(figures);
        for (var level : s.getAllLevels()) {
            Map<String, Integer> types = new LinkedHashMap<>();
            int all = 0;
            for (Entity x : level.getAllEntities()) {
                all++;
                types.merge(net.minecraft.core.registries.BuiltInRegistries.ENTITY_TYPE.getKey(x.getType()).toString(), 1, Integer::sum);
            }
            if (all == 0) continue;
            b.append("; ").append(level.dimension().location()).append(": ").append(all).append(" entities, ")
                .append(level.getChunkSource().getLoadedChunksCount()).append(" chunks (");
            types.entrySet().stream().sorted((a, c) -> c.getValue() - a.getValue()).limit(4)
                .forEach(t -> b.append(t.getValue()).append(' ').append(t.getKey()).append(", "));
            b.setLength(b.length() - 2);
            b.append(')');
        }
        l.event(null, null, "SERVER SLOW: " + b);
        l.problem("WARN", "dune_playlog", "the server stayed slow (below 15 TPS for 30 s); figures in the timeline", List.of());
    }

    // ---------- FTB Quests, without compiling against it ----------

    private static void quests(PlayLog l) {
        if (!ModList.get().isLoaded("ftbquests")) return;
        try {
            Class<?> events = Class.forName("dev.ftb.mods.ftbquests.events.ObjectCompletedEvent");
            Class<?> actor = Class.forName("dev.architectury.event.EventActor");
            Object pass = Class.forName("dev.architectury.event.EventResult").getMethod("pass").invoke(null);
            Object listener = Proxy.newProxyInstance(PlayLogMod.class.getClassLoader(), new Class<?>[] {actor}, (self, method, args) -> {
                switch (method.getName()) {
                    case "equals": return self == args[0];
                    case "hashCode": return System.identityHashCode(self);
                    case "toString": return "Arrakis play log";
                    default:
                }
                door(x -> {
                    Object quest = args[0].getClass().getMethod("getQuest").invoke(args[0]);
                    String code = String.valueOf(quest.getClass().getMethod("getCodeString").invoke(quest));
                    String title = "";
                    try {
                        title = " " + quest.getClass().getMethod("getRawTitle").invoke(quest);
                    } catch (ReflectiveOperationException none) {
                        // the code alone says which quest
                    }
                    x.event(null, null, "quest completed " + code + title);
                });
                return pass;
            });
            Object event = events.getField("QUEST").get(null);
            Class.forName("dev.architectury.event.Event").getMethod("register", Object.class).invoke(event, listener);
        } catch (ReflectiveOperationException | RuntimeException e) {
            l.event(null, null, "quests are not followed: " + e.getClass().getSimpleName());
        }
    }

    // ---------- called by kubejs/server_scripts/dune_playlog.js ----------

    /** The saved state of the server scripts, every ten seconds. */
    public static void watch(MinecraftServer server, CompoundTag data) {
        door(l -> {
            long now = System.currentTimeMillis();
            Gson gson = new Gson();
            for (String key : data.getAllKeys()) {
                if (!key.startsWith("dune_") || key.endsWith("_history") || key.matches(".*_\\d+")) continue;
                String raw = data.getString(key);
                // long documents are cut in pieces by dune_long.js
                if (raw.matches("\\+\\d{1,3}")) {
                    StringBuilder whole = new StringBuilder();
                    for (int i = 0; i < Integer.parseInt(raw.substring(1)); i++) whole.append(data.getString(key + "_" + i));
                    raw = whole.toString();
                }
                if (!raw.startsWith("{") || !WATCH.changed(key, raw)) continue;
                try {
                    Map<?, ?> doc = gson.fromJson(raw, Map.class);
                    for (String line : WATCH.document(key, doc, now)) l.event(null, null, line);
                } catch (com.google.gson.JsonParseException broken) {
                    l.problem("ERROR", "dune_playlog", "saved document " + key + " cannot be read", List.of());
                }
            }
            for (String line : WATCH.stuck(now, server.getPlayerCount() > 0)) {
                l.event(null, null, "possibly stuck: " + line);
                l.problem("WARN", "dune_playlog", "possibly stuck: " + line, List.of());
            }
        });
    }

    /** The House of a player, told at each look; written when it is new. */
    public static void house(ServerPlayer p, String house) {
        door(l -> {
            String before = HOUSES.put(nameOf(p), house);
            if (house.isEmpty() || house.equals(before)) return;
            l.event(nameOf(p), where(p), before == null ? "plays for House " + house : "chose House " + house);
        });
    }

    /** The lots, open and closed, as dune_lots.js lists them. */
    public static void lots(String list) {
        door(l -> l.section("Lots", list));
    }

    static void name(String name) {
        door(l -> l.addName(name));
    }

    static void note(String text) {
        door(l -> l.event(null, null, text));
    }

    public static boolean on() {
        return log != null;
    }
}
