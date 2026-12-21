package fr.dune.pillards;

import com.google.gson.JsonObject;
import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.model.HumanoidModel;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.entity.RenderLayerParent;
import net.minecraft.client.renderer.entity.layers.RenderLayer;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.LivingEntity;

import java.util.HashMap;
import java.util.Map;
import java.util.function.Function;
import java.util.regex.Pattern;

/** Choisit la tenue d'un habitant d'apres sa texture (citizen/maison/metier + sexe), puis son calque de tete d'apres son UUID. */
class CoucheChoix<T extends LivingEntity, M extends HumanoidModel<T>> extends RenderLayer<T, M> {
    private static final Pattern CHEMIN = Pattern.compile("citizen/([^/]+)/(\\w+?)(female|male)(\\d+)(?:_([a-z]))?");
    /** corps + calques de tete deja charges (un par variante) pour une texture */
    private static final class Choix<R> {
        R corps; String prefixeTete, suffixe; R[] tetes; boolean[] lu;
    }
    private final JsonObject maisons;
    private final Map<String, CoucheRelief<T, M>> reliefs;
    private final JsonObject tetes;                       // _tetes.json, null si absent (ancien comportement : corps seul)
    private final Function<String, CoucheRelief<T, M>> chargeur;
    private final Map<ResourceLocation, Choix<CoucheRelief<T, M>>> choix = new HashMap<>();
    private static final Choix<?> VIDE = new Choix<>();

    CoucheChoix(RenderLayerParent<T, M> parent, JsonObject maisons, Map<String, CoucheRelief<T, M>> reliefs,
                JsonObject tetes, Function<String, CoucheRelief<T, M>> chargeur) {
        super(parent);
        this.maisons = maisons;
        this.reliefs = reliefs;
        this.tetes = tetes;
        this.chargeur = chargeur;
    }

    @SuppressWarnings("unchecked")
    private Choix<CoucheRelief<T, M>> trouver(ResourceLocation tex) {
        var m = CHEMIN.matcher(tex.getPath());
        if (!m.find() || !maisons.has(m.group(1))) return (Choix<CoucheRelief<T, M>>) VIDE;
        var metiers = maisons.getAsJsonObject(m.group(1));
        var nom = metiers.has(m.group(2)) ? metiers.get(m.group(2)) : metiers.get("defaut");
        if (nom == null) return (Choix<CoucheRelief<T, M>>) VIDE;
        var c = new Choix<CoucheRelief<T, M>>();
        c.corps = reliefs.get(nom.getAsString());
        if (tetes != null) {
            var mode = tetes.getAsJsonObject("modes").get(nom.getAsString());
            if (mode != null) {
                String h = nom.getAsString().substring(0, nom.getAsString().indexOf('_'));
                c.prefixeTete = h + "_t";
                c.tetes = (CoucheRelief<T, M>[]) new CoucheRelief[DunePillards.NB_TETES];
                // suffixe commun : sexe puis mode, ex. "m_c"
                c.lu = new boolean[DunePillards.NB_TETES];
                c.suffixe = m.group(3).charAt(0) + "_" + mode.getAsString();
            }
        }
        return c;
    }

    /** calque de tete de la variante v (null si aucun pour ce metier) */
    private CoucheRelief<T, M> tete(Choix<CoucheRelief<T, M>> c, int v) {
        if (!c.lu[v]) {
            c.lu[v] = true;
            String n = c.prefixeTete + String.format("%02d", v) + c.suffixe;
            var alias = tetes.getAsJsonObject("tetes").get(n);
            String f = alias == null ? n : alias.getAsString();
            c.tetes[v] = f.isEmpty() ? null : chargeur.apply(f);
        }
        return c.tetes[v];
    }

    @Override
    public void render(PoseStack pose, MultiBufferSource buf, int light, T e, float swing, float amount,
                       float partial, float age, float yaw, float pitch) {
        var tex = getTextureLocation(e);
        if (tex == null) return;
        var c = choix.computeIfAbsent(tex, this::trouver);
        if (c.corps != null) c.corps.render(pose, buf, light, e, swing, amount, partial, age, yaw, pitch);
        if (c.tetes != null) {
            // variante : UUID modulo NB_TETES (meme constante que tetes_dune.NV) ; bits decales pour ne pas suivre l'echelle 0.95-1.05
            var t = tete(c, Math.floorMod(e.getUUID().hashCode() >>> 11, DunePillards.NB_TETES));
            if (t != null) t.render(pose, buf, light, e, swing, amount, partial, age, yaw, pitch);
        }
    }
}
