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
import java.util.regex.Pattern;

/** Picks the outfit of an inhabitant from its texture (citizen/house/job + sex), then its head from its UUID. */
class CoucheChoix<T extends LivingEntity, M extends HumanoidModel<T>> extends RenderLayer<T, M> {
    private static final Pattern CHEMIN = Pattern.compile("citizen/([^/]+)/(\\w+?)(female|male)(\\d+)(?:_([a-z]))?");
    private record Choix<R>(R corps, CouchesTete.Jeu<R> tetes) {}

    private final JsonObject maisons;
    private final Map<String, CoucheRelief<T, M>> reliefs;
    private final CouchesTete<T, M> tetes;
    private final Map<ResourceLocation, Choix<CoucheRelief<T, M>>> choix = new HashMap<>();

    CoucheChoix(RenderLayerParent<T, M> parent, JsonObject maisons, Map<String, CoucheRelief<T, M>> reliefs, CouchesTete<T, M> tetes) {
        super(parent);
        this.maisons = maisons;
        this.reliefs = reliefs;
        this.tetes = tetes;
    }

    private Choix<CoucheRelief<T, M>> trouver(ResourceLocation tex) {
        var m = CHEMIN.matcher(tex.getPath());
        if (!m.find() || !maisons.has(m.group(1))) return new Choix<>(null, null);
        var metiers = maisons.getAsJsonObject(m.group(1));
        var nom = metiers.has(m.group(2)) ? metiers.get(m.group(2)) : metiers.get("defaut");
        if (nom == null) return new Choix<>(null, null);
        return new Choix<>(reliefs.get(nom.getAsString()), tetes.jeu(nom.getAsString(), m.group(3).charAt(0)));
    }

    @Override
    public void render(PoseStack pose, MultiBufferSource buf, int light, T e, float swing, float amount,
                       float partial, float age, float yaw, float pitch) {
        var tex = getTextureLocation(e);
        if (tex == null) return;
        var c = choix.computeIfAbsent(tex, this::trouver);
        if (c.corps() != null) c.corps().render(pose, buf, light, e, swing, amount, partial, age, yaw, pitch);
        if (c.tetes() != null) tetes.dessiner(c.tetes(), pose, buf, light, e, swing, amount, partial, age, yaw, pitch);
    }
}
