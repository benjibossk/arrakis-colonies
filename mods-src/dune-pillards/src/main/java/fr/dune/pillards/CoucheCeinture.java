package fr.dune.pillards;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import net.minecraft.client.Minecraft;
import net.minecraft.client.model.HumanoidModel;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.Sheets;
import net.minecraft.client.renderer.entity.RenderLayerParent;
import net.minecraft.client.renderer.entity.layers.RenderLayer;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.client.resources.model.ModelResourceLocation;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.item.ItemStack;

/** The shield belt around the waist of whoever wears one, lit or not (model: tools/build_shield_belt.py). */
final class CoucheCeinture<T extends LivingEntity, M extends HumanoidModel<T>> extends RenderLayer<T, M> {
    static final ModelResourceLocation MODEL = ModelResourceLocation.standalone(DunePillards.id("item/shield_belt"));
    private static final float SIZE = .7f;         // the strap is 15.2 wide inside, the armour on a body 10
    private static final float WAIST = 10.2f;      // pixels under the neck

    CoucheCeinture(RenderLayerParent<T, M> parent) {
        super(parent);
    }

    @Override
    public void render(PoseStack pose, MultiBufferSource buf, int light, T e, float swing, float amount,
                       float partial, float age, float yaw, float pitch) {
        if (!BouclierClient.belt(e) || e.isInvisible() || getParentModel().young) return;
        // the emitter gives a little light of its own while the shield is up
        if (BouclierClient.on(e)) light = LightTexture.pack(Math.max(11, LightTexture.block(light)), LightTexture.sky(light));
        var mc = Minecraft.getInstance();
        pose.pushPose();
        getParentModel().body.translateAndRotate(pose);
        pose.translate(0, WAIST / 16, 0);
        pose.mulPose(Axis.ZP.rotationDegrees(180));
        pose.scale(SIZE, SIZE, SIZE);
        pose.translate(-8 / 16f, -8 / 16f, -12.45f / 16);
        mc.getItemRenderer().renderModelLists(mc.getModelManager().getModel(MODEL), ItemStack.EMPTY, light,
            OverlayTexture.NO_OVERLAY, pose, buf.getBuffer(Sheets.cutoutBlockSheet()));
        pose.popPose();
    }
}
