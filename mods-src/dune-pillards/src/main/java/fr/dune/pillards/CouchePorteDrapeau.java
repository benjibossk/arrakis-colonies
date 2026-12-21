package fr.dune.pillards;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import net.minecraft.client.model.HumanoidModel;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.entity.LivingEntityRenderer;
import net.minecraft.client.renderer.entity.RenderLayerParent;
import net.minecraft.client.renderer.entity.layers.RenderLayer;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.LivingEntity;
import org.joml.Vector3f;

import java.util.regex.Pattern;

/** Un soldat sur quelques-uns porte l'etendard de sa Maison dans la main gauche ; toujours le meme (UUID). */
class CouchePorteDrapeau<T extends LivingEntity, M extends HumanoidModel<T>> extends RenderLayer<T, M> {
    private static final Pattern GARDE = Pattern.compile("citizen/([^/]+)/(?:knight|guard)\\w*\\d");
    private final String maison;
    private final int unSur;

    /** maison nulle : lue dans la texture de l'habitant. */
    CouchePorteDrapeau(RenderLayerParent<T, M> parent, String maison, int unSur) {
        super(parent);
        this.maison = maison;
        this.unSur = unSur;
    }

    @Override
    public void render(PoseStack pose, MultiBufferSource buf, int light, T e, float swing, float amount,
                       float partial, float age, float yaw, float pitch) {
        if (e.isInvisible() || Math.floorMod(e.getUUID().hashCode(), unSur) != 0 || !e.getOffhandItem().isEmpty()) return;
        String m = maison;
        if (m == null) {
            ResourceLocation tex = getTextureLocation(e);
            var r = tex == null ? null : GARDE.matcher(tex.getPath());
            if (r == null || !r.find()) return;
            m = r.group(1);
        }
        var main = new PoseStack();
        getParentModel().leftArm.translateAndRotate(main);
        var p = main.last().pose().transformPosition(new Vector3f(1.5f / 16, 10f / 16, -1.5f / 16));
        pose.pushPose();
        pose.translate(p.x, p.y, p.z);
        pose.mulPose(Axis.XP.rotationDegrees(180 + 6));      // y vers le haut, legere inclinaison
        pose.translate(0, -.72f, 0);
        Drapeau.dessiner(pose, buf, light, LivingEntityRenderer.getOverlayCoords(e, 0f), "porte", m, e.getId() % 13);
        pose.popPose();
    }
}
