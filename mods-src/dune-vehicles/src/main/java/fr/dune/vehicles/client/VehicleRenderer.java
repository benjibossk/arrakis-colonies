package fr.dune.vehicles.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import com.mojang.math.Axis;
import fr.dune.vehicles.DriftRules;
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
    private static final String[] SIDES = {"right", "left"};
    private static final String[] WINGS = {"wing_fr", "wing_fl", "wing_rr", "wing_rl"};

    /** By look: one for each House for the buggy, the same one throughout for the other kinds. */
    private final VehicleModel[] models;
    private final ResourceLocation[] textures;
    /** Lit texels drawn again at full brightness, or null. */
    private final ResourceLocation glow;

    VehicleRenderer(EntityRendererProvider.Context context, VehicleKind kind) {
        super(context);
        String[] looks = VehicleEntity.variants(kind);
        models = new VehicleModel[looks.length];
        textures = new ResourceLocation[looks.length];
        for (int i = 0; i < looks.length; i++) {
            String look = i > 0 ? kind.id + "_" + looks[i] : kind.id;
            textures[i] = DuneVehicles.id("textures/entity/" + look + ".png");
            models[i] = i > 0 && kind != VehicleKind.BUGGY ? models[0] : VehicleModel.load(context.getResourceManager(),
                    DuneVehicles.id("vehicle_models/" + look + ".json"));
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
        VehicleModel model = models[entity.variant()];
        animate(model, entity, partialTick);
        // one model serves every vehicle of that look: set on each render
        model.bones.forEach((name, part) -> {
            for (Kit kit : Kit.values()) {
                if (name.startsWith("kit_" + kit.id)) {     // some plates hang from a wheel that steers
                    part.visible = kit.in(entity.kitMask());
                }
            }
        });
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

    private static void animate(VehicleModel model, VehicleEntity entity, float partialTick) {
        if (entity.kind().flies()) {
            boolean flying = entity.isFlapping();
            float phase = Mth.lerp(partialTick, entity.flapPhaseO, entity.flapPhase);
            for (String name : WINGS) {
                wing(model, name, flying, phase);
            }
        } else if (entity.kind() == VehicleKind.SUSPENSOR_SPOTTER) {
            spotter(model, DriftRules.ease(Mth.lerp(partialTick, entity.stanceO, entity.stance)),
                    Mth.lerp(partialTick, entity.spinO, entity.spin));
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

    /** The model is drawn with its legs folded. down = 1 gives the pose LANDED of tools/vehicles_mod_floaters.py. */
    private static void spotter(VehicleModel model, float down, float spin) {
        for (String side : SIDES) {
            model.bones.get("leg_" + side).xRot = 0.08F * down;
            model.bones.get("foot_" + side).xRot = -1.53F * down;
        }
        model.bones.get("foot_rear").xRot = 0.85F * (1 - down);
        model.bones.get("spin").yRot = spin;
    }

    /** Same poses as pose() in tools/vehicles_mod_models.py. */
    private static void wing(VehicleModel model, String name, boolean flying, float phase) {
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
