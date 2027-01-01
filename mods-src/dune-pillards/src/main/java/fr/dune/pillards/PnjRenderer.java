package fr.dune.pillards;

import com.google.gson.JsonObject;
import net.minecraft.client.Minecraft;
import net.minecraft.client.model.HumanoidModel;
import net.minecraft.client.model.PlayerModel;
import net.minecraft.client.model.geom.builders.CubeDeformation;
import net.minecraft.client.model.geom.builders.LayerDefinition;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.entity.HumanoidMobRenderer;
import net.minecraft.client.renderer.entity.LivingEntityRenderer;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.item.ProjectileWeaponItem;
import net.minecraft.world.item.ItemStack;
import net.neoforged.neoforge.client.event.RenderLivingEvent;

import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Pattern;

/** Dessine en soldat ou civil d'une Maison les creatures vanilla nommees par nos scripts (Fremen, marchands, Sardaukar). */
class PnjRenderer extends HumanoidMobRenderer<Mob, HumanoidModel<Mob>> {
    private static PnjRenderer moi;
    private static final Map<String, Optional<ResourceLocation>> TEXTURES = new HashMap<>();
    private static HumanoidModel.ArmPose poseAvant;
    private static final Map<String, String> PATROUILLES = Map.ofEntries(
        Map.entry("harkonnen_trooper", "dune:harkonnen/knight"),
        Map.entry("harkonnen_rifleman", "dune:harkonnen/archer"),
        Map.entry("harkonnen_overseer", "dune:harkonnen/noble"),
        Map.entry("sardaukar", "dune:corrino/guardsardaukar"),
        Map.entry("brigand", "dune:contrebande/knight"),
        Map.entry("brigand_rifleman", "dune:contrebande/archer"),
        Map.entry("fremen_warrior", "dune:fremen/knight"),
        Map.entry("fremen_rifleman", "dune:fremen/archer"),
        Map.entry("atreides_trooper", "dune:atreides/knight"),
        Map.entry("corrino_trooper", "dune:corrino/knight"),
        Map.entry("smuggler_trooper", "dune:contrebande/knight"));

    PnjRenderer(EntityRendererProvider.Context c) {
        super(c, new HumanoidModel<>(LayerDefinition.create(PlayerModel.createMesh(CubeDeformation.NONE, false), 128, 64).bakeRoot()), .5f);
        model.hat.visible = false;
    }

    static void installer(EntityRendererProvider.Context c, JsonObject maisons) {
        TEXTURES.clear();
        moi = new PnjRenderer(c);
        DunePillards.habiller(moi, maisons);
        BouclierClient.add(moi);   // Holtzman shield, last layer
    }

    /** Texture d'un PNJ, ou null s'il garde son apparence normale. */
    private static ResourceLocation texture(LivingEntity e) {
        // House marker set by dune_pillards.js on camp raiders: name style insertion "dune:<house>/<job>" (synced to clients)
        String marque = marque(e);
        if (marque != null) {
            String job = marque.substring(marque.indexOf('/') + 1);
            int v = Math.floorMod(e.getUUID().hashCode() >> 3, 4);
            return charger("minecolonies:" + marque.substring(5) + "male1" + (job.equals("guardsardaukar") || marque.startsWith("dune:pnj/") ? "" : "_" + "abdw".charAt(v)));
        }
        var t = e.getType();
        boolean husk = t == EntityType.HUSK;
        if (!husk && t != EntityType.VILLAGER && t != EntityType.WANDERING_TRADER || e.isBaby()) return null;
        String nom = nom(e);
        int h = Math.floorMod(e.getUUID().hashCode() >> 3, 24);
        String cle;
        if (husk) {
            if (!nom.contains("sardaukar")) return null;
            cle = "minecolonies:corrino/guardsardaukarmale1";
        } else {
            String m = nom.contains("fremen") ? "fremen" : nom.contains("atréide") || nom.contains("atreides") ? "atreides"
                : nom.contains("harkonnen") ? "harkonnen" : nom.contains("contreband") || nom.contains("smuggler") ? "contrebande"
                : nom.contains("bene gesserit") || nom.contains("bene-gesserit") || nom.contains("bene_gesserit") || nom.contains("benegesserit") ? "benegesserit" : null;   // texture folder of House bene_gesserit
            // owner's rule: no plain vanilla body, a villager without a marker wears the relief clothes of the House of the planet
            if (m == null) m = maisonDuMonde(e);
            boolean garde = m.equals("fremen") && t == EntityType.VILLAGER && h % 3 != 0;
            boolean rev = m.equals("benegesserit") && (nom.contains("rév") || nom.contains("rev") || nom.contains("mère") || nom.contains("mere"));
            String metier = nom.contains("naib") || nom.contains("intendant") || rev ? "noble" : garde ? "knight" : "citizen";
            cle = "minecolonies:" + m + "/" + metier + "male" + (garde ? 1 : 1 + h % 3) + "_" + "abdw".charAt(h / 6);
        }
        return charger(cle);
    }

    static String marque(LivingEntity e) {
        if (!(e instanceof Mob)) return null;
        var n = e.getCustomName();
        String i = n == null ? null : n.getStyle().getInsertion();
        if (i != null && i.matches("dune:[a-z]+/[a-z]+")) return i;
        // patrols of the dune_creatures mod
        var id = BuiltInRegistries.ENTITY_TYPE.getKey(e.getType());
        if (id.getNamespace().equals("dune_creatures")) return PATROUILLES.get(id.getPath());
        // the people of Chronicle Caravans (caravan master, guards, road builder, mayor) are smugglers
        if (id.getNamespace().equals("chroniclecaravans")) {
            return switch (id.getPath()) {
                case "caravan_master", "town_mayor" -> "dune:contrebande/noble";
                case "caravan_guard" -> "dune:contrebande/knight";
                case "road_builder" -> "dune:contrebande/builder";
                default -> null;
            };
        }
        // illagers left in old worlds: drawn as Harkonnen, never with the illager body
        var t = e.getType();
        return t == EntityType.PILLAGER ? "dune:harkonnen/archer" : t == EntityType.VINDICATOR ? "dune:harkonnen/knight"
            : t == EntityType.EVOKER ? "dune:harkonnen/noble" : null;
    }

    /** Name in lower case, with its translation key: the key is the same in every language. */
    private static String nom(LivingEntity e) {
        var n = e.getCustomName();
        if (n == null) return "";
        String cle = n.getContents() instanceof net.minecraft.network.chat.contents.TranslatableContents tr ? tr.getKey() + " " : "";
        return (cle + n.getString()).toLowerCase(Locale.ROOT);
    }

    private static String maisonDuMonde(LivingEntity e) {
        String d = e.level().dimension().location().getPath();
        return d.contains("arrakis") ? "fremen" : d.contains("caladan") ? "atreides" : d.contains("giedi") ? "harkonnen"
            : d.contains("kaitain") ? "corrino" : d.contains("wallach") ? "benegesserit" : "contrebande";
    }

    private static ResourceLocation charger(String cle) {
        return TEXTURES.computeIfAbsent(cle, k -> {
            var id = ResourceLocation.parse(k.replace(":", ":textures/entity/citizen/") + ".png");
            if (Minecraft.getInstance().getResourceManager().getResource(id).isPresent()) return Optional.of(id);
            DunePillards.LOG.warn("Texture de PNJ absente : {}", id);
            return Optional.empty();
        }).orElse(null);
    }

    @Override
    public ResourceLocation getTextureLocation(Mob e) {
        var t = texture(e);
        return t == null ? ResourceLocation.parse("minecolonies:textures/entity/citizen/corrino/guardsardaukarmale1.png") : t;
    }

    static void avant(RenderLivingEvent.Pre<?, ?> ev) {
        var e = ev.getEntity();
        if (moi != null && ev.getRenderer() != moi && e instanceof Mob mob && texture(e) != null) {
            ev.setCanceled(true);
            float g = echelle(e);
            ev.getPoseStack().pushPose();
            ev.getPoseStack().scale(g, g, g);
            moi.render(mob, e.getYRot(), ev.getPartialTick(), ev.getPoseStack(), ev.getMultiBufferSource(), ev.getPackedLight());
            ev.getPoseStack().popPose();
            return;
        }
        armeDeGarde(ev);
        // taille : +/-5 % deterministe par individu (hitbox inchangee), pas pour les enfants
        float f = echelle(e);
        if (ev.getRenderer() != moi && f != 1f) {
            ev.getPoseStack().pushPose();
            ev.getPoseStack().scale(f, f, f);
            mis = true;
        }
        // tireurs : le serveur garde l'arc (l'IA en depend), le joueur voit un fusil
        if (tireur(e) && ev.getRenderer().getModel() instanceof HumanoidModel<?> m) {
            if (e.getMainHandItem().getItem() instanceof ProjectileWeaponItem) {
                String maison = marque(e);
                boolean harko = maison != null ? maison.startsWith("dune:harkonnen/")
                    : BuiltInRegistries.ENTITY_TYPE.getKey(e.getType()).getPath().contains("barbarian");
                var fusil = BuiltInRegistries.ITEM.get(ResourceLocation.fromNamespaceAndPath("dune", harko ? "fusil_harkonnen"
                    : maison != null && maison.startsWith("dune:synoche/") ? "fusil_synoche"
                    : maison != null && maison.startsWith("dune:corrino/") ? "fusil_sardaukar" : "fusil_lasgun"));
                e.setItemSlot(EquipmentSlot.MAINHAND, new ItemStack(fusil));
            }
            poseAvant = m.rightArmPose;
            m.rightArmPose = HumanoidModel.ArmPose.CROSSBOW_HOLD;
        }
    }

    private static final Pattern HABITANT = Pattern.compile("citizen/([^/]+)/");
    private static final Map<String, String> LAMES = Map.of("harkonnen", "lame_harkonnen", "atreides", "lame_atreides",
        "fremen", "lame_crys", "corrino", "lame_sardaukar", "contrebande", "lame_contrebande", "benegesserit", "lame_gom_jabbar");
    private static List<ItemStack> mains;
    private static ItemStack mainDroite, mainGauche;

    /** Guards of a colony dressed by a House: they ask for plain swords, bows and shields by level, the player sees the
     * blade or the rifle of the House. Only for the time of the drawing: the real items come back in apres(). */
    @SuppressWarnings({"unchecked", "rawtypes"})
    private static void armeDeGarde(RenderLivingEvent.Pre<?, ?> ev) {
        if (!(ev.getEntity() instanceof Mob m) || !BuiltInRegistries.ENTITY_TYPE.getKey(m.getType()).toString().equals("minecolonies:citizen")) return;
        if (!(m.getHandSlots() instanceof List l) || l.size() < 2) return;
        ItemStack droite = (ItemStack) l.get(0), gauche = (ItemStack) l.get(1);
        String arme = jeu(droite), autre = jeu(gauche);
        boolean lame = arme.endsWith("_sword"), arc = arme.equals("bow") || arme.equals("crossbow"), bouclier = autre.equals("shield");
        if (!lame && !arc && !bouclier) return;
        var tex = ((LivingEntityRenderer) ev.getRenderer()).getTextureLocation(m);
        var r = HABITANT.matcher(tex == null ? "" : tex.getPath());
        String maison = r.find() ? r.group(1) : "";
        if (!LAMES.containsKey(maison)) return;
        mains = l; mainDroite = droite; mainGauche = gauche;
        if (lame || arc) {
            String nom = lame ? LAMES.get(maison) : maison.equals("harkonnen") ? "fusil_harkonnen" : maison.equals("corrino") ? "fusil_sardaukar" : "fusil_lasgun";
            l.set(0, new ItemStack(BuiltInRegistries.ITEM.get(ResourceLocation.fromNamespaceAndPath("dune", nom))));
        }
        if (bouclier) l.set(1, ItemStack.EMPTY);   // nobody carries a wooden shield on Arrakis
    }

    /** Name of an item of the vanilla game, or "". */
    private static String jeu(ItemStack s) {
        var id = BuiltInRegistries.ITEM.getKey(s.getItem());
        return s.isEmpty() || !id.getNamespace().equals("minecraft") ? "" : id.getPath();
    }

    private static boolean mis;

    private static float echelle(LivingEntity e) {
        var ns = BuiltInRegistries.ENTITY_TYPE.getKey(e.getType()).getNamespace();
        boolean cible = ns.equals("minecolonies") || texture(e) != null;
        if (!cible || e.isBaby() || e.getBbHeight() < 1.5f) return 1f;
        return 0.95f + 0.1f * ((e.getUUID().hashCode() >>> 3 & 1023) / 1023f);
    }

    static void apres(RenderLivingEvent.Post<?, ?> ev) {
        if (mis) { ev.getPoseStack().popPose(); mis = false; }
        if (mains != null) { mains.set(0, mainDroite); mains.set(1, mainGauche); mains = null; }
        if (tireur(ev.getEntity()) && ev.getRenderer().getModel() instanceof HumanoidModel<?> m && poseAvant != null) {
            m.rightArmPose = poseAvant;
            poseAvant = null;
        }
    }

    static boolean tireur(LivingEntity e) {
        var id = BuiltInRegistries.ENTITY_TYPE.getKey(e.getType());
        if (e.getType() == EntityType.PILLAGER) return true;
        if (id.getNamespace().equals("dune_creatures")) return id.getPath().endsWith("_rifleman");
        if (!id.getNamespace().equals("minecolonies")) return false;
        // amazon archers have no "archer" in their id: the House marker tells
        String m = marque(e);
        return id.getPath().contains("archer") || m != null && m.endsWith("/archer");
    }
}
