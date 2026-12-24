package fr.dune.worms.entity.IK.worm;

import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.culling.Frustum;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix3f;
import org.joml.Matrix4f;
import software.bernie.geckolib.renderer.GeoEntityRenderer;

public class WormHeadSegmentRenderer extends GeoEntityRenderer<WormHeadSegment> {


    public WormHeadSegmentRenderer(EntityRendererProvider.Context renderManager) {
        super(renderManager, new WormHeadSegmentModel());
    }

    @Override
    public boolean shouldRender(WormHeadSegment pLivingEntity, Frustum pCamera, double pCamX, double pCamY, double pCamZ) {
        // the model is much larger than the hitbox: test the box it really fills
        Vec3 scale = pLivingEntity.getVisualScale();
        double reach = Math.max(scale.x, Math.max(scale.y, scale.z)) * 2;
        return pCamera.isVisible(AABB.ofSize(pLivingEntity.position().add(0, scale.y / 2, 0), reach, reach, reach));
    }

    @Override
    public void render(WormHeadSegment entity, float entityYaw, float partialTick, PoseStack poseStack, MultiBufferSource bufferSource, int packedLight) {
        poseStack.pushPose();
        Vec3 dirVec = entity.getRenderDirectionVector(partialTick);
        Vec3 upVec = entity.getRenderUpVector(partialTick);
        Matrix4f matrix = new Matrix4f();
        matrix.rotateTowards(dirVec.toVector3f(), upVec.toVector3f());
        Vec3 scaleVec = entity.getVisualScale();

        // rendering executes at the position of the entity (feet) but we want it in the middle
        poseStack.translate(0, scaleVec.y/2f, 0);
        poseStack.mulPose(matrix);
        // the scale shrinks the normals and nothing restores them: the worm would only get the ambient light
        Matrix3f normals = new Matrix3f(poseStack.last().normal());
        poseStack.scale((float)scaleVec.x, (float)scaleVec.y, (float)scaleVec.z);
        poseStack.last().normal().set(normals);

        super.render(entity, entityYaw, partialTick, poseStack, bufferSource, 15728640);
        poseStack.popPose();
    }
}



