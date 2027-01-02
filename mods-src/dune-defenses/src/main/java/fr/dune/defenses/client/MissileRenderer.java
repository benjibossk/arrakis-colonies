package fr.dune.defenses.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import fr.dune.defenses.DuneDefenses;
import fr.dune.defenses.TurretMissile;
import fr.dune.defenses.TurretPlan;
import java.util.List;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.phys.Vec3;

final class MissileRenderer extends EntityRenderer<TurretMissile> {
    private final List<DefenseModel> models;

    MissileRenderer(EntityRendererProvider.Context context) {
        super(context);
        models = TurretPlan.HOUSES.stream().map(name -> new DefenseModel(context.getResourceManager(), "missile_" + name)).toList();
    }

    @Override
    public void render(TurretMissile missile, float yaw, float partial, PoseStack poses, MultiBufferSource buffers, int light) {
        Vec3 way = missile.getDeltaMovement();
        poses.pushPose();
        poses.translate(0, missile.getBbHeight() / 2, 0);
        poses.mulPose(Axis.YP.rotation((float) -Math.atan2(way.x, -way.z)));
        poses.mulPose(Axis.XP.rotation((float) Math.atan2(way.y, way.horizontalDistance())));
        poses.scale(-1, -1, 1);
        models.get(missile.house()).draw(poses, buffers, light);
        poses.popPose();
        super.render(missile, yaw, partial, poses, buffers, light);
    }

    @Override
    public ResourceLocation getTextureLocation(TurretMissile missile) {
        return DuneDefenses.id("textures/entity/missile_" + TurretPlan.HOUSES.get(missile.house()) + ".png");
    }
}
