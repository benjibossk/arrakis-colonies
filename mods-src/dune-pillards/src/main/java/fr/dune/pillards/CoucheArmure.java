package fr.dune.pillards;

import com.google.gson.JsonObject;
import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.model.EntityModel;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.entity.LivingEntityRenderer;
import net.minecraft.client.renderer.entity.RenderLayerParent;
import net.minecraft.client.renderer.entity.layers.HumanoidArmorLayer;
import net.minecraft.client.renderer.entity.layers.RenderLayer;
import net.minecraft.world.entity.LivingEntity;

import java.util.List;
import java.util.regex.Pattern;

/** Vanilla armour and the volumes of a worn House outfit (TenueJoueur): never on top of an NPC outfit.
 * L'armure du jeu (bottes en or des visiteurs...) ne s'affiche pas sur qui porte deja la tenue de sa Maison. */
final class CoucheArmure<T extends LivingEntity, M extends EntityModel<T>> extends RenderLayer<T, M> {
    private static final Pattern MAISON = Pattern.compile("citizen/([^/]+)/");
    private final RenderLayer<T, M> origine;
    private final JsonObject maisons;

    private CoucheArmure(RenderLayerParent<T, M> parent, RenderLayer<T, M> origine, JsonObject maisons) {
        super(parent);
        this.origine = origine;
        this.maisons = maisons;
    }

    /** maisons nul : la tenue est fixe, l'armure du jeu est toujours cachee. */
    @SuppressWarnings({"unchecked", "rawtypes"})
    static int poser(LivingEntityRenderer lr, JsonObject maisons) {
        try {
            var f = LivingEntityRenderer.class.getDeclaredField("layers");
            f.setAccessible(true);
            List couches = (List) f.get(lr);
            int n = 0;
            for (int i = 0; i < couches.size(); i++)
                if (couches.get(i) instanceof RenderLayer a && (a instanceof HumanoidArmorLayer || a instanceof TenueJoueur)) { couches.set(i, new CoucheArmure(lr, a, maisons)); n++; }
            return n;
        } catch (ReflectiveOperationException ex) {
            DunePillards.LOG.warn("Armure du jeu non masquee : {}", ex.toString());
            return 0;
        }
    }

    @Override
    public void render(PoseStack pose, MultiBufferSource buf, int light, T e, float swing, float amount,
                       float partial, float age, float yaw, float pitch) {
        if (maisons == null) return;
        var tex = getTextureLocation(e);
        var r = tex == null ? null : MAISON.matcher(tex.getPath());
        if (r != null && r.find() && maisons.has(r.group(1))) return;
        origine.render(pose, buf, light, e, swing, amount, partial, age, yaw, pitch);
    }
}
