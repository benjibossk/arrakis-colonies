package fr.dune.worms.client.ride;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import fr.dune.worms.entity.ride.RideSailEntity;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.culling.Frustum;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.inventory.InventoryMenu;
import net.minecraft.world.phys.Vec3;

/** The sail above its rider: it unfolds from their back, sways a little and closes on itself. */
public class RideSailRenderer extends EntityRenderer<RideSailEntity> {
    private static final float SIZE = 1.5f;

    public RideSailRenderer(EntityRendererProvider.Context context) {
        super(context);
    }

    @Override
    public void render(RideSailEntity sail, float yaw, float partialTick, PoseStack pose, MultiBufferSource buffers, int light) {
        Player owner = sail.owner();
        float open = sail.openness(partialTick);
        if (owner == null || open <= 0.02f) return;
        Vec3 shift = owner.getPosition(partialTick).subtract(sail.getPosition(partialTick));
        float time = sail.tickCount + partialTick;
        pose.pushPose();
        pose.translate(shift.x, shift.y + 1.3, shift.z);
        pose.mulPose(Axis.YP.rotationDegrees(180 - Mth.rotLerp(partialTick, owner.yBodyRotO, owner.yBodyRot)));
        pose.mulPose(Axis.ZP.rotationDegrees(4 * Mth.sin(time * 0.11f)));
        // the lines run out first, then the cloth spreads
        pose.scale(SIZE * open * open, SIZE * Mth.sqrt(open), SIZE * open);
        // the lines of the model meet at the middle of its block
        pose.translate(-0.5, -0.5, -0.5);
        RideModels.draw(RideModels.SAIL, pose, buffers, light);
        pose.popPose();
        super.render(sail, yaw, partialTick, pose, buffers, light);
    }

    @Override
    public boolean shouldRender(RideSailEntity sail, Frustum frustum, double x, double y, double z) {
        return sail.shouldRender(x, y, z);
    }

    @Override
    public ResourceLocation getTextureLocation(RideSailEntity sail) {
        return InventoryMenu.BLOCK_ATLAS;
    }
}
