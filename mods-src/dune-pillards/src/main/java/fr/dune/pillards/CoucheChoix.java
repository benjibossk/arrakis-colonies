package fr.dune.pillards;

import com.google.gson.JsonObject;
import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.model.HumanoidModel;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.entity.RenderLayerParent;
import net.minecraft.client.renderer.entity.layers.RenderLayer;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.item.ArmorItem;
import net.minecraft.world.item.ArmorMaterials;

import java.util.HashMap;
import java.util.Map;
import java.util.regex.Pattern;

/** Picks the outfit of an inhabitant from its texture (citizen/house/job + sex), then its head from its UUID. */
class CoucheChoix<T extends LivingEntity, M extends HumanoidModel<T>> extends RenderLayer<T, M> {
    private static final Pattern CHEMIN = Pattern.compile("citizen/([^/]+)/(\\w+?)(female|male)(\\d+)(?:_([a-z]))?");
    private static final Pattern PLASTRON = Pattern.compile("dune:(\\w+?)_(?:(recruit|trooper|elite|champion)_)?chestplate");
    private static final Map<String, String> MAISONS = Map.of("smugglers", "contrebande", "bene_gesserit", "benegesserit");
    private record Cle(ResourceLocation texture, String palier) {}
    private record Choix<R>(R corps, CouchesTete.Jeu<R> tetes) {}

    private final JsonObject maisons;
    private final Map<String, CoucheRelief<T, M>> reliefs;
    private final CouchesTete<T, M> tetes;
    private final Map<Cle, Choix<CoucheRelief<T, M>>> choix = new HashMap<>();

    CoucheChoix(RenderLayerParent<T, M> parent, JsonObject maisons, Map<String, CoucheRelief<T, M>> reliefs, CouchesTete<T, M> tetes) {
        super(parent);
        this.maisons = maisons;
        this.reliefs = reliefs;
        this.tetes = tetes;
    }

    /**
     * A guard is drawn in the armour tier it really wears, read on its chestplate: "recruit", "trooper", "" (the House
     * outfit, tier 3), "elite" or "champion"; "atreides/elite" when the piece belongs to a House. Vanilla armour counts
     * by its material, and a colony guard without a chestplate is a recruit.
     */
    private static String palier(LivingEntity e) {
        var item = e.getItemBySlot(EquipmentSlot.CHEST).getItem();
        if (!(item instanceof ArmorItem a))
            return BuiltInRegistries.ENTITY_TYPE.getKey(e.getType()).toString().equals("minecolonies:citizen") ? "recruit" : "";
        var m = PLASTRON.matcher(BuiltInRegistries.ITEM.getKey(item).toString());
        if (m.matches()) return MAISONS.getOrDefault(m.group(1), m.group(1)) + "/" + (m.group(2) == null ? "" : m.group(2));
        var mat = a.getMaterial();
        return mat.is(ArmorMaterials.LEATHER.getKey()) ? "recruit" : mat.is(ArmorMaterials.CHAIN.getKey()) ? "trooper"
            : mat.is(ArmorMaterials.DIAMOND.getKey()) ? "elite" : mat.is(ArmorMaterials.NETHERITE.getKey()) ? "champion" : "";
    }

    private static boolean garde(String metier) {
        return metier.equals("knight") || metier.equals("archer") || metier.equals("druid");
    }

    private Choix<CoucheRelief<T, M>> trouver(Cle cle) {
        var m = CHEMIN.matcher(cle.texture().getPath());
        if (!m.find() || !maisons.has(m.group(1))) return new Choix<>(null, null);
        String maison = m.group(1), metier = m.group(2), palier = cle.palier();
        if (garde(metier)) {
            int i = palier.indexOf('/');
            if (i >= 0 && maisons.has(palier.substring(0, i))) maison = palier.substring(0, i);   // the armour of another House shows as it is
            palier = palier.substring(i + 1);
            if (!palier.isEmpty() && maisons.getAsJsonObject(maison).has(palier + "guard")) metier = palier + "guard";
        }
        var metiers = maisons.getAsJsonObject(maison);
        var nom = metiers.has(metier) ? metiers.get(metier) : metiers.get("defaut");
        if (nom == null) return new Choix<>(null, null);
        return new Choix<>(reliefs.get(nom.getAsString()), tetes.jeu(nom.getAsString(), m.group(3).charAt(0)));
    }

    @Override
    public void render(PoseStack pose, MultiBufferSource buf, int light, T e, float swing, float amount,
                       float partial, float age, float yaw, float pitch) {
        var tex = getTextureLocation(e);
        if (tex == null) return;
        var c = choix.computeIfAbsent(new Cle(tex, palier(e)), this::trouver);
        if (c.corps() != null) c.corps().render(pose, buf, light, e, swing, amount, partial, age, yaw, pitch);
        if (c.tetes() != null) tetes.dessiner(c.tetes(), pose, buf, light, e, swing, amount, partial, age, yaw, pitch);
    }
}
