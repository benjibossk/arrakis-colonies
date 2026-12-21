package fr.dune.pillards;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.mojang.logging.LogUtils;
import net.minecraft.client.Minecraft;
import net.minecraft.client.model.HumanoidModel;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.client.renderer.entity.LivingEntityRenderer;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.client.event.EntityRenderersEvent;
import org.slf4j.Logger;

import java.util.Collections;
import java.util.HashMap;
import java.util.IdentityHashMap;
import java.util.Map;

/** Pose les tenues en relief decrites par relief/_regles.json. Relu a chaque rechargement des ressources (F3+T). */
@Mod(value = "dune_pillards", dist = Dist.CLIENT)
public class DunePillards {
    static final Logger LOG = LogUtils.getLogger();

    public DunePillards(IEventBus bus) {
        bus.addListener(DunePillards::couches);
        bus.addListener(DunePillards::objets);
        var jeu = net.neoforged.neoforge.common.NeoForge.EVENT_BUS;
        jeu.addListener(net.neoforged.neoforge.client.event.RenderLivingEvent.Pre.class, PnjRenderer::avant);
        jeu.addListener(net.neoforged.neoforge.client.event.RenderLivingEvent.Post.class, PnjRenderer::apres);
        bus.addListener((net.neoforged.neoforge.client.event.RegisterClientReloadListenersEvent e) ->
            e.registerReloadListener((net.minecraft.server.packs.resources.ResourceManagerReloadListener) rm -> { if (rendu != null) rendu.vider(); }));
    }

    private static RenduObjets rendu;

    /** Tout objet dune: dont le nom commence par un de ces mots est dessine par RenduObjets. */
    private static final java.util.regex.Pattern OBJETS = java.util.regex.Pattern.compile("(mat|etendard|fanion|lame|fusil)_\\w+");

    private static void objets(net.neoforged.neoforge.client.extensions.common.RegisterClientExtensionsEvent e) {
        var ext = new net.neoforged.neoforge.client.extensions.common.IClientItemExtensions() {
            @Override
            public net.minecraft.client.renderer.BlockEntityWithoutLevelRenderer getCustomRenderer() {
                if (rendu == null) rendu = new RenduObjets();
                return rendu;
            }
        };
        int n = 0;
        for (var o : BuiltInRegistries.ITEM.entrySet()) {
            var cle = o.getKey().location();
            if (!cle.getNamespace().equals("dune") || !OBJETS.matcher(cle.getPath()).matches()) continue;
            e.registerItem(ext, o.getValue());
            n++;
        }
        LOG.info("{} drapeaux et armes dessines en relief", n);
    }

    static ResourceLocation id(String chemin) {
        return ResourceLocation.fromNamespaceAndPath("dune_pillards", chemin);
    }

    /** nombre de variantes de visage par Maison ; identique a tetes_dune.NV (verifie via _tetes.json) */
    static final int NB_TETES = 20;

    static JsonObject lire(String nom) throws java.io.IOException {
        try (var r = Minecraft.getInstance().getResourceManager().openAsReader(id("relief/" + nom + ".json"))) {
            return JsonParser.parseReader(r).getAsJsonObject();
        }
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    private static CoucheRelief relief(LivingEntityRenderer lr, String nom) {
        try {
            var lueur = id("textures/relief/" + nom + "_lueur.png");
            boolean brille = Minecraft.getInstance().getResourceManager().getResource(lueur).isPresent();
            return new CoucheRelief(lr, lire(nom), id("textures/relief/" + nom + ".png"), brille ? lueur : null);
        } catch (Exception ex) {
            LOG.warn("Relief illisible pour {} : {}", nom, ex.toString());
            return null;
        }
    }

    /** Tenue choisie par la texture (citizen/maison/metier) et porte-drapeau pour un garde sur trois. */
    @SuppressWarnings({"unchecked", "rawtypes"})
    static void habiller(LivingEntityRenderer lr, JsonObject maisons) {
        Map<String, CoucheRelief> parNom = new HashMap<>();
        for (var m : maisons.entrySet())
            for (var j : m.getValue().getAsJsonObject().entrySet()) {
                String nom = j.getValue().getAsString();
                if (!parNom.containsKey(nom)) {
                    parNom.put(nom, relief(lr, nom));
                }
            }
        JsonObject tetes = null;
        try { tetes = lire("_tetes"); } catch (Exception ex) { LOG.info("Pas de calques de tete (_tetes.json) : tenues sans variantes de visage"); }
        if (tetes != null && tetes.get("nv").getAsInt() != NB_TETES)
            LOG.warn("_tetes.json : nv={} different de NB_TETES={}", tetes.get("nv").getAsInt(), NB_TETES);
        lr.addLayer(new CoucheChoix(lr, maisons, parNom, tetes, (java.util.function.Function<String, CoucheRelief>) (String n) -> relief(lr, n)));
        lr.addLayer(new CouchePorteDrapeau(lr, null, 3));
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    private static void couches(EntityRenderersEvent.AddLayers e) {
        JsonObject regles;
        try {
            regles = lire("_regles");
        } catch (Exception ex) {
            LOG.warn("Regles de relief illisibles : {}", ex.toString());
            return;
        }
        Drapeau.vider();
        int fixes = 0, habitants = 0, armures = 0;
        var entites = regles.getAsJsonObject("entites");
        var maisons = regles.getAsJsonObject("citoyens");
        var vus = Collections.newSetFromMap(new IdentityHashMap<Object, Boolean>());
        for (var type : BuiltInRegistries.ENTITY_TYPE) {
            var cle = BuiltInRegistries.ENTITY_TYPE.getKey(type);
            boolean fixe = entites.has(cle.toString());
            if (!fixe && !cle.getNamespace().equals("minecolonies")) continue;
            EntityRenderer rendu = e.getRenderer((net.minecraft.world.entity.EntityType) type);
            if (!(rendu instanceof LivingEntityRenderer lr) || !(lr.getModel() instanceof HumanoidModel)) continue;
            if (!vus.add(rendu)) continue;
            if (fixe) {
                var c = relief(lr, entites.get(cle.toString()).getAsString());
                if (c != null) { armures += CoucheArmure.poser(lr, null); lr.addLayer(c); fixes++; }
                String nom = cle.getPath();
                if (!nom.contains("archer"))
                    lr.addLayer(new CouchePorteDrapeau(lr, nom.contains("barbarian") ? "harkonnen" : "corrino", nom.contains("chief") ? 1 : 5));
            } else {
                habiller(lr, maisons);
                armures += CoucheArmure.poser(lr, maisons);
                habitants++;
            }
        }
        LOG.info("Armure du jeu masquee sur les tenues des Maisons");
        PnjRenderer.installer(e.getContext(), maisons);
        int soldats = 0;
        for (var type : BuiltInRegistries.ENTITY_TYPE) {
            if (!BuiltInRegistries.ENTITY_TYPE.getKey(type).toString().equals("tacznpcs:npc")) continue;
            Object hote = e.getRenderer((net.minecraft.world.entity.EntityType) type);
            for (String champ : new String[]{"wideRenderer", "slimRenderer"}) try {
                var f = hote.getClass().getDeclaredField(champ);
                f.setAccessible(true);
                habiller((LivingEntityRenderer) f.get(hote), maisons);
                armures += CoucheArmure.poser((LivingEntityRenderer) f.get(hote), maisons);
                soldats++;
            } catch (Exception ex) {
                LOG.warn("Soldats tacznpcs sans relief : {}", ex.toString());
            }
        }
        LOG.info("Tenues posees sur {} modeles de soldats a arme a feu", soldats);
        LOG.info("Armures en relief posees sur {} types de pillards, {} types d'habitants", fixes, habitants);
    }
}
