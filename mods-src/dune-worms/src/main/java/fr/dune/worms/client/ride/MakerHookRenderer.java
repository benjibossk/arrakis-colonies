package fr.dune.worms.client.ride;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import fr.dune.worms.entity.IK.worm.WormSegment;
import fr.dune.worms.entity.ride.MakerHookEntity;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.culling.Frustum;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.core.BlockPos;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.inventory.InventoryMenu;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix3f;
import org.joml.Matrix4f;
import org.joml.Quaternionf;
import org.joml.Vector3f;

/** The hook head, turned away from the hand that holds it, and the cable between the two. */
public class MakerHookRenderer extends EntityRenderer<MakerHookEntity> {
    private static final int PIECES = 16;
    private static final float HALF = 0.022f;

    public MakerHookRenderer(EntityRendererProvider.Context context) {
        super(context);
    }

    @Override
    public void render(MakerHookEntity hook, float yaw, float partialTick, PoseStack pose, MultiBufferSource buffers, int light) {
        Player owner = hook.owner();
        if (owner == null) return;
        Vec3 drawn = hook.getPosition(partialTick);
        WormSegment segment = hook.segment();
        Vec3 at = segment == null ? drawn : hook.anchor(segment, partialTick);
        Vec3 hand = hand(owner, hook.side(), partialTick);
        Vec3 pull = at.subtract(hand);
        if (pull.lengthSqr() < 0.01) return;
        light = lightAt(hook, segment == null ? at : at.add(0, 1, 0));

        pose.pushPose();
        pose.translate(at.x - drawn.x, at.y - drawn.y, at.z - drawn.z);
        Vector3f y = pull.normalize().toVector3f();
        // the two claws stand upright: one of them digs into the hide
        Vector3f x = new Vector3f(0, 1, 0).sub(new Vector3f(y).mul(y.y));
        if (x.lengthSquared() < 0.001f) x.set(1, 0, 0);
        x.normalize();
        Vector3f z = new Vector3f(x).cross(y);
        pose.pushPose();
        pose.mulPose(new Quaternionf().setFromNormalized(new Matrix3f(x, y, z)));
        pose.translate(-0.5, -0.5, -0.5);
        RideModels.draw(RideModels.HOOK, pose, buffers, light);
        pose.popPose();

        Vector3f from = new Vector3f(y).mul(-0.45f), to = pull.scale(-1).toVector3f();
        // taut once it holds, a little slack while it flies
        float sag = segment == null ? 0.03f * (float) pull.length() : 0;
        Vector3f side = new Vector3f(y).cross(0, 1, 0);
        if (side.lengthSquared() < 0.001f) side.set(1, 0, 0);
        side.normalize(HALF);
        Vector3f above = new Vector3f(side).cross(y).normalize(HALF);
        ribbon(pose.last().pose(), buffers, from, to, side, sag, light);
        ribbon(pose.last().pose(), buffers, from, to, above, sag, light);
        pose.popPose();
        super.render(hook, yaw, partialTick, pose, buffers, light);
    }

    private static void ribbon(Matrix4f pose, MultiBufferSource buffers, Vector3f from, Vector3f to, Vector3f half, float sag, int light) {
        VertexConsumer line = buffers.getBuffer(RenderType.leash());
        for (int i = 0; i <= PIECES; i++) {
            float t = i / (float) PIECES, shade = i % 2 == 0 ? 0.13f : 0.19f;
            float x = Mth.lerp(t, from.x, to.x), y = Mth.lerp(t, from.y, to.y) - sag * 4 * t * (1 - t), z = Mth.lerp(t, from.z, to.z);
            line.addVertex(pose, x - half.x, y - half.y, z - half.z).setColor(shade, shade, shade, 1).setLight(light);
            line.addVertex(pose, x + half.x, y + half.y, z + half.z).setColor(shade, shade, shade, 1).setLight(light);
        }
    }

    /** The hand of the player, as the vanilla player model holds it. */
    private Vec3 hand(Player player, int side, float partialTick) {
        Minecraft minecraft = Minecraft.getInstance();
        if (player == minecraft.player && minecraft.options.getCameraType().isFirstPerson()) {
            float yaw = player.getViewYRot(partialTick), pitch = player.getViewXRot(partialTick);
            Vec3 look = Vec3.directionFromRotation(pitch, yaw), right = Vec3.directionFromRotation(0, yaw + 90);
            return player.getEyePosition(partialTick).add(look.scale(0.6)).add(right.scale(0.36 * side))
                    .add(look.cross(right).scale(0.3));
        }
        float yaw = Mth.rotLerp(partialTick, player.yBodyRotO, player.yBodyRot);
        Vec3 front = Vec3.directionFromRotation(0, yaw), right = Vec3.directionFromRotation(0, yaw + 90);
        return player.getPosition(partialTick).add(0, 0.8, 0).add(front.scale(0.36)).add(right.scale(0.35 * side));
    }

    private static int lightAt(MakerHookEntity hook, Vec3 at) {
        BlockPos pos = BlockPos.containing(at);
        return LightTexture.pack(hook.level().getBrightness(LightLayer.BLOCK, pos), hook.level().getBrightness(LightLayer.SKY, pos));
    }

    /** The cable may cross the screen while the hook itself is out of it. */
    @Override
    public boolean shouldRender(MakerHookEntity hook, Frustum frustum, double x, double y, double z) {
        return hook.shouldRender(x, y, z);
    }

    @Override
    public ResourceLocation getTextureLocation(MakerHookEntity hook) {
        return InventoryMenu.BLOCK_ATLAS;
    }
}
