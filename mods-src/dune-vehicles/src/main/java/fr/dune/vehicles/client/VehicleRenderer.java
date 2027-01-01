package fr.dune.vehicles.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import com.mojang.math.Axis;
import fr.dune.vehicles.Kit;
import fr.dune.vehicles.DuneVehicles;
import fr.dune.vehicles.VehicleEntity;
import fr.dune.vehicles.VehicleKind;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.Mth;

final class VehicleRenderer extends EntityRenderer<VehicleEntity> {
    private static final String[] WINGS = {"wing_fr", "wing_fl", "wing_rr", "wing_rl"};

    private final VehicleModel model;
    private final ResourceLocation[] textures;
    /** Lit texels drawn again at full brightness, or null. */
    private final ResourceLocation glow;

    VehicleRenderer(EntityRendererProvider.Context context, VehicleKind kind) {
        super(context);
        model = VehicleModel.load(context.getResourceManager(), DuneVehicles.id("vehicle_models/" + kind.id + ".json"));
        textures = new ResourceLocation[VehicleEntity.VARIANTS.length];
        for (int i = 0; i < textures.length; i++) {
            String suffix = kind.flies() && i > 0 ? "_" + VehicleEntity.VARIANTS[i] : "";
            textures[i] = DuneVehicles.id("textures/entity/" + kind.id + suffix + ".png");
        }
        glow = kind.lit() ? DuneVehicles.id("textures/entity/" + kind.id + "_glow.png") : null;
        shadowRadius = kind.width * 0.45F;
    }

    @Override
    public ResourceLocation getTextureLocation(VehicleEntity entity) {
        return textures[entity.variant()];
    }

    @Override
    public void render(VehicleEntity entity, float yaw, float partialTick, PoseStack poseStack,
            MultiBufferSource buffers, int light) {
        animate(entity, partialTick);
        // one model serves every vehicle of the kind: set on each render
        for (Kit kit : Kit.values()) {
            ModelPart part = model.bones.get("kit_" + kit.id);
            if (part != null) {
                part.visible = kit.in(entity.kitMask());
            }
        }
        poseStack.pushPose();
        poseStack.mulPose(Axis.YP.rotationDegrees(180.0F - yaw));
        poseStack.scale(-1.0F, -1.0F, 1.0F);
        VertexConsumer consumer = buffers.getBuffer(RenderType.entityTranslucent(getTextureLocation(entity)));
        model.root.render(poseStack, consumer, light, OverlayTexture.NO_OVERLAY);
        if (glow != null) {
            model.root.render(poseStack, buffers.getBuffer(RenderType.eyes(glow)), light, OverlayTexture.NO_OVERLAY);
        }
        if (model.glass != null) {
            model.glass.render(poseStack, buffers.getBuffer(GlassLayer.of(getTextureLocation(entity))), light,
                    OverlayTexture.NO_OVERLAY);
        }
        poseStack.popPose();
        super.render(entity, yaw, partialTick, poseStack, buffers, light);
    }

    private void animate(VehicleEntity entity, float partialTick) {
        if (entity.kind().flies()) {
            boolean flying = entity.isFlapping();
            float phase = Mth.lerp(partialTick, entity.flapPhaseO, entity.flapPhase);
            for (String name : WINGS) {
                wing(name, flying, phase);
            }
        } else {
            float angle = Mth.lerp(partialTick, entity.wheelAngleO, entity.wheelAngle);
            float steer = Mth.lerp(partialTick, entity.steerO, entity.steer);
            model.bones.forEach((name, part) -> {
                if (name.startsWith("wheel")) {
                    part.xRot = angle;
                } else if (name.startsWith("steer")) {
                    part.yRot = steer;
                }
            });
        }
    }

    /** Same poses as pose() in tools/vehicles_mod_models.py. */
    private void wing(String name, boolean flying, float phase) {
        ModelPart wing = model.bones.get(name);
        ModelPart tip = model.bones.get(name + "_tip");
        float side = name.endsWith("r") ? 1 : -1;
        boolean rear = name.startsWith("wing_r");
        if (flying) {
            float p = phase + (rear ? 1.6F : 0);
            wing.setRotation(0, side * (rear ? 0.38F : 0.12F), side * (0.12F + 0.42F * Mth.sin(p)));
            tip.setRotation(0, side * 0.08F, side * 0.32F * Mth.sin(p - 0.9F));
        } else {
            wing.setRotation(0, side * (rear ? 1.38F : 1.22F), side * (rear ? 0.06F : 0.20F));
            tip.setRotation(0, side * 0.12F, side * -0.04F);
        }
    }
}
