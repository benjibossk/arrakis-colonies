package fr.dune.ships.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import dev.ryanhcode.sable.api.sublevel.ClientSubLevelContainer;
import dev.ryanhcode.sable.api.sublevel.SubLevelContainer;
import dev.ryanhcode.sable.companion.math.Pose3dc;
import dev.ryanhcode.sable.sublevel.ClientSubLevel;
import dev.ryanhcode.sable.sublevel.SubLevel;
import fr.dune.ships.CableGeometry;
import fr.dune.ships.CableView;
import fr.dune.ships.ShipNetwork;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.core.BlockPos;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.phys.Vec3;
import net.neoforged.neoforge.client.event.RenderLevelStageEvent;
import org.joml.Vector3d;

/**
 * The cables between a carrier and its load, from the very poses the two ships are drawn with this frame, so that they
 * do not shake against them.
 */
final class CableRenderer {
    private static final ResourceLocation WHITE = ResourceLocation.withDefaultNamespace("textures/misc/white.png");
    /** Half widths, in blocks: the cable, and the jaw that holds the load. */
    private static final double CABLE = 0.1;
    private static final double JAW = 0.3;
    private static final double JAW_LENGTH = 0.5;

    private CableRenderer() {
    }

    static void render(RenderLevelStageEvent event) {
        if (CableView.isEmpty() || event.getStage() != RenderLevelStageEvent.Stage.AFTER_ENTITIES) {
            return;
        }
        Minecraft client = Minecraft.getInstance();
        ClientLevel level = client.level;
        if (level == null) {
            return;
        }
        ClientSubLevelContainer ships = SubLevelContainer.getContainer(level);
        if (ships == null) {
            return;
        }
        MultiBufferSource.BufferSource buffers = client.renderBuffers().bufferSource();
        RenderType type = RenderType.entitySolid(WHITE);
        VertexConsumer out = buffers.getBuffer(type);
        Vec3 eye = event.getCamera().getPosition();
        PoseStack.Pose pose = event.getPoseStack().last();
        for (ShipNetwork.Cables cables : CableView.held()) {
            SubLevel carrier = ships.getSubLevel(cables.carrier());
            SubLevel load = ships.getSubLevel(cables.load());
            if (!(carrier instanceof ClientSubLevel over) || !(load instanceof ClientSubLevel under)
                    || over.isRemoved() || under.isRemoved()) {
                continue;
            }
            Pose3dc above = over.renderPose();
            Pose3dc below = under.renderPose();
            for (CableView.Ends ends : cables.ends()) {
                CableGeometry.Point from = world(above, ends.carrier());
                CableGeometry.Point to = world(below, ends.load());
                int sections = CableGeometry.sections(from, to);
                for (int i = 0; i < sections; i++) {
                    bar(out, pose, level, eye, CableGeometry.between(from, to, (double) i / sections),
                            CableGeometry.between(from, to, (i + 1.0) / sections), CABLE, 78);
                }
                double length = Math.sqrt(squared(from, to));
                if (length > JAW_LENGTH) {
                    bar(out, pose, level, eye, CableGeometry.between(from, to, 1 - JAW_LENGTH / length), to, JAW, 55);
                }
            }
        }
        buffers.endBatch(type);
    }

    private static double squared(CableGeometry.Point a, CableGeometry.Point b) {
        double dx = a.x() - b.x(), dy = a.y() - b.y(), dz = a.z() - b.z();
        return dx * dx + dy * dy + dz * dz;
    }

    private static CableGeometry.Point world(Pose3dc pose, CableGeometry.Point plot) {
        Vector3d at = pose.transformPosition(new Vector3d(plot.x(), plot.y(), plot.z()), new Vector3d());
        return new CableGeometry.Point(at.x, at.y, at.z);
    }

    private static void bar(VertexConsumer out, PoseStack.Pose pose, ClientLevel level, Vec3 eye,
            CableGeometry.Point from, CableGeometry.Point to, double half, int grey) {
        CableGeometry.Point middle = CableGeometry.between(from, to, 0.5);
        int light = LevelRenderer.getLightColor(level, BlockPos.containing(middle.x(), middle.y(), middle.z()));
        for (CableGeometry.Face face : CableGeometry.bar(from, to, half)) {
            CableGeometry.Point normal = face.normal();
            for (CableGeometry.Point corner : new CableGeometry.Point[] {face.a(), face.b(), face.c(), face.d()}) {
                // steel, a touch blue
                out.addVertex(pose, (float) (corner.x() - eye.x), (float) (corner.y() - eye.y),
                                (float) (corner.z() - eye.z))
                        .setColor(grey, grey + 3, grey + 8, 255)
                        .setUv(0, 0)
                        .setOverlay(OverlayTexture.NO_OVERLAY)
                        .setLight(light)
                        .setNormal(pose, (float) normal.x(), (float) normal.y(), (float) normal.z());
            }
        }
    }
}
