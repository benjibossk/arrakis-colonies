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
import java.util.Optional;
import java.util.regex.Pattern;

/** Choisit la tenue d'un habitant d'apres sa texture : citizen/maison/metier + sexe + numero. */
class CoucheChoix<T extends LivingEntity, M extends HumanoidModel<T>> extends RenderLayer<T, M> {
    private static final Pattern CHEMIN = Pattern.compile("citizen/([^/]+)/(\\w+?)(?:female|male)\\d");
    private final JsonObject maisons;
    private final Map<String, CoucheRelief<T, M>> reliefs;
    private final Map<ResourceLocation, Optional<CoucheRelief<T, M>>> choix = new HashMap<>();

    CoucheChoix(RenderLayerParent<T, M> parent, JsonObject maisons, Map<String, CoucheRelief<T, M>> reliefs) {
        super(parent);
        this.maisons = maisons;
        this.reliefs = reliefs;
    }

    private Optional<CoucheRelief<T, M>> trouver(ResourceLocation tex) {
        var m = CHEMIN.matcher(tex.getPath());
        if (!m.find() || !maisons.has(m.group(1))) return Optional.empty();
        var metiers = maisons.getAsJsonObject(m.group(1));
        var nom = metiers.has(m.group(2)) ? metiers.get(m.group(2)) : metiers.get("defaut");
        return nom == null ? Optional.empty() : Optional.ofNullable(reliefs.get(nom.getAsString()));
    }

    @Override
    public void render(PoseStack pose, MultiBufferSource buf, int light, T e, float swing, float amount,
                       float partial, float age, float yaw, float pitch) {
        var tex = getTextureLocation(e);
        if (tex == null) return;
        choix.computeIfAbsent(tex, this::trouver)
            .ifPresent(c -> c.render(pose, buf, light, e, swing, amount, partial, age, yaw, pitch));
    }
}
