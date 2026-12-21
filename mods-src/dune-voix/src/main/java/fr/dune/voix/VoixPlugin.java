package fr.dune.voix;

import de.maxhenkel.voicechat.api.ForgeVoicechatPlugin;
import de.maxhenkel.voicechat.api.VoicechatApi;
import de.maxhenkel.voicechat.api.VoicechatConnection;
import de.maxhenkel.voicechat.api.VoicechatPlugin;
import de.maxhenkel.voicechat.api.events.EventRegistration;
import de.maxhenkel.voicechat.api.events.MicrophonePacketEvent;
import de.maxhenkel.voicechat.api.events.PlayerDisconnectedEvent;
import de.maxhenkel.voicechat.api.events.VoicechatServerStoppedEvent;
import de.maxhenkel.voicechat.api.opus.OpusDecoder;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.neoforged.fml.loading.FMLPaths;
import net.neoforged.neoforge.server.ServerLifecycleHooks;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.vosk.LibVosk;
import org.vosk.LogLevel;
import org.vosk.Model;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.*;

@ForgeVoicechatPlugin
public final class VoixPlugin implements VoicechatPlugin {
    static final Logger LOG = LoggerFactory.getLogger("dune_voix");
    static final String TAG = "dune_voix";
    static final long SILENCE_MS = 400;

    private VoicechatApi api;
    private volatile Model model;
    /** Thread unique : décodage Opus + Vosk, hors du thread serveur et du thread réseau de SVC. */
    private final ScheduledExecutorService exec = Executors.newSingleThreadScheduledExecutor(r -> {
        Thread t = new Thread(r, "dune_voix-vosk");
        t.setDaemon(true);
        return t;
    });
    private final Map<UUID, Session> sessions = new ConcurrentHashMap<>();

    private static final class Session {
        OpusDecoder decoder;
        Reconnaisseur rec;
        long dernier;
        boolean actif;
    }

    @Override public String getPluginId() { return DuneVoix.MODID; }

    @Override
    public void initialize(VoicechatApi api) {
        this.api = api;
        Path dir = FMLPaths.CONFIGDIR.get().resolve("dune_voix").resolve("model");
        CompletableFuture.runAsync(() -> {
            if (!Files.isDirectory(dir)) { LOG.error("Modèle Vosk absent : {} (voir README)", dir); return; }
            try {
                LibVosk.setLogLevel(LogLevel.WARNINGS);
                long t0 = System.currentTimeMillis();
                model = new Model(dir.toString());
                LOG.info("Modèle Vosk chargé ({} ms) : {} ; grammaire {}", System.currentTimeMillis() - t0, dir, Grammaire.normalise(Grammaire.depuisNatif(Grammaire.json())));
            } catch (Throwable e) {
                LOG.error("Échec du chargement du modèle Vosk", e);
            }
        }, exec);
        exec.scheduleWithFixedDelay(this::verifierSilences, 100, 100, TimeUnit.MILLISECONDS);
        LOG.info("Plugin Simple Voice Chat dune_voix initialisé");
    }

    @Override
    public void registerEvents(EventRegistration reg) {
        reg.registerEvent(MicrophonePacketEvent.class, this::onMicro);
        reg.registerEvent(PlayerDisconnectedEvent.class, e -> {
            UUID id = e.getPlayerUuid();
            exec.execute(() -> fermer(sessions.remove(id)));
        });
        reg.registerEvent(VoicechatServerStoppedEvent.class, e -> exec.execute(() -> {
            sessions.values().forEach(this::fermer);
            sessions.clear();
        }));
    }

    private void onMicro(MicrophonePacketEvent e) {
        if (model == null) return;
        VoicechatConnection con = e.getSenderConnection();
        if (con == null || !(con.getPlayer().getPlayer() instanceof ServerPlayer sp)) return;
        if (!sp.getTags().contains(TAG)) return;
        UUID id = sp.getUUID();
        byte[] opus = e.getPacket().getOpusEncodedData();
        long now = System.currentTimeMillis();
        exec.execute(() -> traiter(id, opus, now));
    }

    private void traiter(UUID id, byte[] opus, long now) {
        try {
            Session s = sessions.get(id);
            if (s == null) {
                s = new Session();
                s.decoder = api.createDecoder();
                s.rec = new Reconnaisseur(model);
                sessions.put(id, s);
            }
            s.dernier = now;
            if (opus.length == 0) { finEnonce(id, s); return; } // paquet vide = fin de prise de parole
            s.actif = true;
            short[] pcm = s.decoder.decode(opus);
            String o = s.rec.accepte48k(pcm);
            if (o != null) executer(id, o);
        } catch (Throwable t) {
            LOG.warn("Erreur de reconnaissance vocale", t);
        }
    }

    private void verifierSilences() {
        long now = System.currentTimeMillis();
        sessions.forEach((id, s) -> {
            if (s.actif && now - s.dernier > SILENCE_MS) finEnonce(id, s);
        });
    }

    private void finEnonce(UUID id, Session s) {
        if (!s.actif) return;
        s.actif = false;
        s.decoder.resetState();
        String o = s.rec.fin();
        if (o != null) executer(id, o);
    }

    private void executer(UUID id, String ordre) {
        MinecraftServer srv = ServerLifecycleHooks.getCurrentServer();
        if (srv == null) return;
        srv.execute(() -> {
            ServerPlayer p = srv.getPlayerList().getPlayer(id);
            if (p == null) return;
            LOG.info("Voix reconnue : {} -> {}", p.getGameProfile().getName(), ordre);
            srv.getCommands().performPrefixedCommand(srv.createCommandSourceStack().withSuppressedOutput(),
                    "dune_voix_ordre " + p.getGameProfile().getName() + " " + ordre);
        });
    }

    private void fermer(Session s) {
        if (s == null) return;
        try { s.rec.close(); } catch (Throwable ignored) { }
        try { s.decoder.close(); } catch (Throwable ignored) { }
    }
}
