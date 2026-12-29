package fr.dune.pillards;

import com.google.gson.JsonParser;
import com.mojang.blaze3d.vertex.VertexConsumer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.ParticleStatus;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.packs.resources.ResourceManagerReloadListener;
import net.minecraft.util.Mth;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.phys.shapes.VoxelShape;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.ModContainer;
import net.neoforged.fml.config.ModConfig;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.client.event.RegisterClientReloadListenersEvent;
import net.neoforged.neoforge.client.event.RenderLevelStageEvent;
import net.neoforged.neoforge.client.gui.ConfigurationScreen;
import net.neoforged.neoforge.client.gui.IConfigScreenFactory;
import net.neoforged.neoforge.common.ModConfigSpec;
import net.neoforged.neoforge.common.NeoForge;
import org.joml.Matrix3f;
import org.joml.Matrix4f;
import org.joml.Vector3f;

import java.util.Random;

/**
 * Tumbleweeds on Arrakis. Purely a picture on this client: no entity, no packet, nothing on the server,
 * nothing the worm can hear. Only reached from DunePillards, which is a client-only mod class.
 */
final class Virevoltants {
    private static final ModConfigSpec.BooleanValue ACTIF;
    private static final ModConfigSpec REGLAGES;
    static {
        var b = new ModConfigSpec.Builder();
        ACTIF = b.comment("Dry bushes rolling with the wind across Arrakis (only drawn on your screen).")
                .translation("dune_pillards.configuration.tumbleweeds")
                .define("tumbleweeds", true);
        REGLAGES = b.build();
    }

    private static final ResourceKey<Level> ARRAKIS = ResourceKey.create(Registries.DIMENSION, ResourceLocation.parse("dune:arrakis"));
    private static final ResourceKey<Biome> ERG = biome("erg"), SEL = biome("salt_flats"), PROFOND = biome("deep_desert");
    private static final int APPARITION_MIN = 24, APPARITION_MAX = 56, MODELES = 3;
    private static final double DETAIL = 24;

    private static final VirevoltantPhysique.Buisson[] BUISSONS = new VirevoltantPhysique.Buisson[VirevoltantPhysique.PLAFOND_TEMPETE];
    private static final int[] LUMIERE = new int[VirevoltantPhysique.PLAFOND_TEMPETE];
    private static final Random ALEA = new Random();
    private static ClientLevel monde;
    private static int nombre, attente;

    private static final BlockPos.MutableBlockPos POS = new BlockPos.MutableBlockPos();
    private static final VirevoltantPhysique.Monde SOL = (x, y, z) -> {
        BlockState etat = monde.getBlockState(POS.set(x, y, z));
        if (!etat.getFluidState().isEmpty()) return -1;
        VoxelShape forme = etat.getCollisionShape(monde, POS);
        return forme.isEmpty() ? 0 : forme.max(Direction.Axis.Y);
    };

    private static ResourceKey<Biome> biome(String nom) {
        return ResourceKey.create(Registries.BIOME, ResourceLocation.fromNamespaceAndPath("dune", nom));
    }

    static void brancher(IEventBus bus, ModContainer conteneur) {
        conteneur.registerConfig(ModConfig.Type.CLIENT, REGLAGES);
        conteneur.registerExtensionPoint(IConfigScreenFactory.class, ConfigurationScreen::new);
        bus.addListener((RegisterClientReloadListenersEvent e) ->
                e.registerReloadListener((ResourceManagerReloadListener) rm -> maillages = null));
        NeoForge.EVENT_BUS.addListener((ClientTickEvent.Post e) -> tick());
        NeoForge.EVENT_BUS.addListener(Virevoltants::dessiner);
    }

    private static void vider() {
        for (int i = 0; i < nombre; i++) BUISSONS[i] = null;
        nombre = 0;
        attente = 40;
    }

    private static void tick() {
        var mc = Minecraft.getInstance();
        ClientLevel niveau = mc.level;
        if (niveau != monde) {
            vider();
            monde = niveau;
        }
        var joueur = mc.player;
        if (niveau == null || joueur == null || niveau.dimension() != ARRAKIS || mc.isPaused()) return;
        boolean tempete = niveau.getThunderLevel(1) > 0.5f;
        ParticleStatus p = mc.options.particles().get();
        int plafond = VirevoltantPhysique.plafond(tempete,
                p == ParticleStatus.MINIMAL ? VirevoltantPhysique.MINIMAL : p == ParticleStatus.DECREASED ? VirevoltantPhysique.REDUIT : VirevoltantPhysique.TOUT,
                ACTIF.get());
        if (plafond == 0) {
            if (nombre > 0) vider();
            return;
        }
        double vent = VirevoltantPhysique.ventAngle(niveau.getDayTime());

        int vivants = 0;
        for (int i = 0; i < nombre; i++) {
            var b = BUISSONS[i];
            boolean reste = niveau.hasChunk(Mth.floor(b.x) >> 4, Mth.floor(b.z) >> 4)
                    && VirevoltantPhysique.avancer(b, vent, tempete, joueur.getX(), joueur.getZ(), SOL);
            // rolled under a roof: indoors is not for tumbleweeds
            if (reste && !b.fin && b.age % 8 == 0
                    && niveau.getHeight(Heightmap.Types.MOTION_BLOCKING, Mth.floor(b.x), Mth.floor(b.z)) > b.sol + 2.5) b.fin = true;
            if (!reste) {
                BUISSONS[i--] = BUISSONS[--nombre];
                BUISSONS[nombre] = null;
                continue;
            }
            if (!b.fin && ++vivants > plafond) b.fin = true;      // the storm is over: the extra ones fade
        }
        for (int i = 0; i < nombre; i++) {
            var b = BUISSONS[i];
            LUMIERE[i] = LevelRenderer.getLightColor(niveau, POS.set(Mth.floor(b.x), Mth.floor(b.y + b.rayon), Mth.floor(b.z)));
        }

        if (--attente > 0 || vivants >= plafond || nombre >= BUISSONS.length) return;
        attente = 20;                                             // if this try fails
        if (niveau.getBrightness(LightLayer.SKY, POS.set(joueur.getX(), joueur.getEyeY(), joueur.getZ())) == 0) return;
        if (essayer(niveau, joueur.getX(), joueur.getY(), joueur.getZ(), vent))
            attente = tempete ? 6 + ALEA.nextInt(20) : 100 + ALEA.nextInt(200);
    }

    /** One place, mostly upwind so that it rolls past the player, never close to them. */
    private static boolean essayer(ClientLevel niveau, double jx, double jy, double jz, double vent) {
        double a = vent + Math.PI + (ALEA.nextDouble() - 0.5) * 2.8;
        double d = APPARITION_MIN + ALEA.nextDouble() * (APPARITION_MAX - APPARITION_MIN);
        double x = jx + Math.sin(a) * d, z = jz + Math.cos(a) * d;
        int bx = Mth.floor(x), bz = Mth.floor(z);
        if (!niveau.hasChunk(bx >> 4, bz >> 4)) return false;
        int y = niveau.getHeight(Heightmap.Types.MOTION_BLOCKING, bx, bz);
        if (y <= niveau.getMinBuildHeight() || Math.abs(y - jy) > 32) return false;
        var ici = niveau.getBiome(POS.set(bx, y, bz));
        if (!(ici.is(ERG) || ici.is(SEL) || ici.is(PROFOND) && ALEA.nextFloat() < 0.15f)) return false;
        double sol = VirevoltantPhysique.sol(SOL, x, y - 1, z);
        if (!(Math.abs(sol - y) < 0.6)) return false;             // water, or nothing to stand on
        var b = new VirevoltantPhysique.Buisson();
        b.poser(x, sol, z);
        b.rayon = 0.30 + ALEA.nextDouble() * 0.25;                // 0.6 to 1.1 block across
        b.allure = 0.8 + ALEA.nextDouble() * 0.4;
        b.phase = ALEA.nextDouble() * 6.28;
        b.vie = 400 + ALEA.nextInt(300);
        b.modele = ALEA.nextInt(MODELES);
        b.alea = ALEA.nextLong() | 1;
        b.cap = b.pcap = vent;
        b.roulis = b.proulis = ALEA.nextDouble() * 6.28;
        LUMIERE[nombre] = LevelRenderer.getLightColor(niveau, POS.set(bx, y, bz));
        BUISSONS[nombre++] = b;
        return true;
    }

    // ------------------------------------------------------------------ drawing
    /** Each twig is a three sided stick: three quads. Built once from the json, thickest twigs first. */
    private record Maillage(float[] points, float[] normales, float[] uv, int quads) {}

    private static Maillage[] maillages;
    private static RenderType plein, fondu;     // made on first use, not while the mod is being built
    private static final Matrix4f MODELE = new Matrix4f();
    private static final Matrix3f TOURNE = new Matrix3f();
    private static final Vector3f P = new Vector3f(), N = new Vector3f();

    private static Maillage[] charger() {
        ResourceLocation peau = DunePillards.id("textures/misc/virevoltant.png");
        plein = RenderType.entityCutoutNoCull(peau);
        fondu = RenderType.entityTranslucent(peau);
        var lus = new Maillage[MODELES];
        for (int i = 0; i < MODELES; i++) {
            try (var r = Minecraft.getInstance().getResourceManager().openAsReader(DunePillards.id("virevoltant/" + (i + 1) + ".json"))) {
                var brins = JsonParser.parseReader(r).getAsJsonObject().getAsJsonArray("twigs");
                int n = brins.size(), q = 0;
                float[] points = new float[n * 36], normales = new float[n * 9], uv = new float[n * 24];
                for (var e : brins) {
                    var s = e.getAsJsonArray();
                    var a = new Vector3f(s.get(0).getAsFloat(), s.get(1).getAsFloat(), s.get(2).getAsFloat());
                    var b = new Vector3f(s.get(3).getAsFloat(), s.get(4).getAsFloat(), s.get(5).getAsFloat());
                    float large = s.get(6).getAsFloat();
                    int ton = s.get(7).getAsInt();
                    var d = new Vector3f(b).sub(a).normalize();
                    var u = new Vector3f(d).cross(Math.abs(d.y) < 0.95f ? new Vector3f(0, 1, 0) : new Vector3f(1, 0, 0)).normalize();
                    var v = new Vector3f(d).cross(u);
                    Vector3f[] coin = new Vector3f[3];
                    for (int k = 0; k < 3; k++) {
                        double t = k * Math.PI * 2 / 3;
                        coin[k] = new Vector3f(u).mul((float) Math.cos(t)).add(new Vector3f(v).mul((float) Math.sin(t))).mul(large * 0.575f);
                    }
                    float u0 = ton / 4f, u1 = u0 + 1 / 16f, v1 = Math.min(1f, a.distance(b) * 2);
                    for (int k = 0; k < 3; k++, q++) {
                        Vector3f c = coin[k], c2 = coin[(k + 1) % 3];
                        Vector3f[] s4 = {new Vector3f(a).add(c), new Vector3f(a).add(c2), new Vector3f(b).add(c2), new Vector3f(b).add(c)};
                        for (int j = 0; j < 4; j++) {
                            mettre(points, q * 12 + j * 3, s4[j]);
                            uv[q * 8 + j * 2] = j == 1 || j == 2 ? u1 : u0;
                            uv[q * 8 + j * 2 + 1] = j > 1 ? v1 : 0;
                        }
                        mettre(normales, q * 3, new Vector3f(c).add(c2).normalize());
                    }
                }
                lus[i] = new Maillage(points, normales, uv, q);
            } catch (Exception ex) {
                DunePillards.LOG.warn("Unreadable tumbleweed {}: {}", i + 1, ex.toString());
                lus[i] = new Maillage(new float[0], new float[0], new float[0], 0);
            }
        }
        return lus;
    }

    private static void mettre(float[] dans, int a, Vector3f v) {
        dans[a] = v.x;
        dans[a + 1] = v.y;
        dans[a + 2] = v.z;
    }

    private static void dessiner(RenderLevelStageEvent ev) {
        if (ev.getStage() != RenderLevelStageEvent.Stage.AFTER_ENTITIES || nombre == 0) return;
        var mc = Minecraft.getInstance();
        if (mc.level != monde || monde.dimension() != ARRAKIS) return;
        if (maillages == null) maillages = charger();
        float pt = ev.getPartialTick().getGameTimeDeltaPartialTick(false);
        var buf = mc.renderBuffers().bufferSource();
        lot(ev, buf, plein, pt, true);       // solid ones need no sorting
        lot(ev, buf, fondu, pt, false);     // only those fading in or out
    }

    private static void lot(RenderLevelStageEvent ev, MultiBufferSource.BufferSource buf, RenderType type, float pt, boolean pleins) {
        var cam = ev.getCamera().getPosition();
        Vector3f regard = ev.getCamera().getLookVector();
        VertexConsumer vc = null;
        for (int i = 0; i < nombre; i++) {
            var b = BUISSONS[i];
            float alpha = Mth.lerp(pt, b.palpha, b.alpha);
            if (alpha <= 0.02f || (alpha >= 1) != pleins) continue;
            float x = (float) (Mth.lerp(pt, b.px, b.x) - cam.x);
            float y = (float) (Mth.lerp(pt, b.py, b.y) + b.rayon - cam.y);
            float z = (float) (Mth.lerp(pt, b.pz, b.z) - cam.z);
            float loin = x * x + y * y + z * z;
            if (loin > 9 && x * regard.x + y * regard.y + z * regard.z < 0) continue;   // behind
            float cap = (float) (b.pcap + (b.cap - b.pcap) * pt), roulis = (float) Mth.lerp(pt, b.proulis, b.roulis);
            MODELE.set(ev.getPoseStack().last().pose()).translate(x, y, z).rotateY(cap).rotateX(roulis).scale((float) b.rayon);
            TOURNE.rotationY(cap).rotateX(roulis);
            var m = maillages[b.modele];
            int quads = loin > DETAIL * DETAIL ? m.quads() * 11 / 20 : m.quads();   // far away, the thick twigs only
            int couleur = ((int) (alpha * 255) << 24) | 0xFFFFFF, lumiere = LUMIERE[i];
            if (vc == null) vc = buf.getBuffer(type);
            float[] pts = m.points(), nor = m.normales(), uv = m.uv();
            for (int q = 0; q < quads; q++) {
                TOURNE.transform(N.set(nor[q * 3], nor[q * 3 + 1], nor[q * 3 + 2]));
                for (int j = 0; j < 4; j++) {
                    int k = q * 12 + j * 3;
                    MODELE.transformPosition(P.set(pts[k], pts[k + 1], pts[k + 2]));
                    vc.addVertex(P.x, P.y, P.z, couleur, uv[q * 8 + j * 2], uv[q * 8 + j * 2 + 1],
                            OverlayTexture.NO_OVERLAY, lumiere, N.x, N.y, N.z);
                }
            }
        }
        if (vc != null) buf.endBatch(type);
    }
}
