package fr.dune.defenses.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import com.mojang.math.Axis;
import fr.dune.defenses.TurretControlBlockEntity;
import fr.dune.defenses.TurretPlan;
import fr.dune.defenses.TurretRules;
import java.util.List;
import net.createmod.catnip.ghostblock.GhostBlocks;
import net.createmod.catnip.outliner.Outliner;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.client.renderer.LightTexture;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.Sheets;
import net.minecraft.client.renderer.block.BlockRenderDispatcher;
import net.minecraft.client.renderer.blockentity.BlockEntityRenderer;
import net.minecraft.client.renderer.blockentity.BlockEntityRendererProvider;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.AABB;
import net.neoforged.neoforge.client.model.data.ModelData;

/** The head over its well, or the plan: the lowest layer still to build, as pale blocks. */
final class TurretRenderer implements BlockEntityRenderer<TurretControlBlockEntity> {
    private static final float LIFT = 144;
    private static final int LAMPS_ABOVE = 10;
    private static final int ABOVE_DOORS = 10;
    private static List<DefenseModel> models = List.of();

    TurretRenderer(BlockEntityRendererProvider.Context context) {
        var resources = Minecraft.getInstance().getResourceManager();
        models = TurretPlan.HOUSES.stream().map(name -> new DefenseModel(resources, name)).toList();
    }

    @Override
    public void render(TurretControlBlockEntity turret, float partial, PoseStack poses, MultiBufferSource buffers, int light, int overlay) {
        if (!turret.assembled()) {
            if (turret.showsPlan()) {
                showPlan(turret, poses, buffers);
            }
            return;
        }
        DefenseModel model = models.get(turret.house());
        pose(model, turret, partial);
        poses.pushPose();
        poses.translate(0.5, 1, 0.5);
        poses.mulPose(Axis.YP.rotationDegrees(-90 * TurretPlan.quarters(turret.facing())));
        poses.scale(-1, -1, 1);
        model.draw(poses, buffers, LevelRenderer.getLightColor(turret.getLevel(), turret.getBlockPos().above(LAMPS_ABOVE)));
        poses.popPose();
    }

    private static void pose(DefenseModel model, TurretControlBlockEntity turret, float partial) {
        float progress = turret.progress(partial);
        float door = (float) Math.PI * TurretRules.door(progress);
        float up = LIFT * TurretRules.up(progress);
        float hat = -1.95f * TurretRules.cap(progress);
        float yaw = (float) Math.toRadians(turret.yaw(partial));
        float tilt = (float) Math.toRadians(turret.tilt(partial));
        model.pose("doorl", part -> part.zRot = door);
        model.pose("doorr", part -> part.zRot = -door);
        boolean seen = !unseen(turret, progress);
        model.pose("lift", part -> {
            part.visible = seen;
            part.y -= up;
        });
        for (int i = 0; i < 3; i++) {
            float share = up * i / 3;
            model.pose("mast" + i, part -> {
                part.visible = seen;
                part.y -= share;
            });
        }
        model.pose("yaw", part -> part.yRot = yaw);
        model.pose("head", part -> part.xRot = tilt);
        model.pose("hatl", part -> part.xRot = hat);
        model.pose("hatr", part -> part.xRot = hat);
        // one missile less, one nose less in the tubes: left and right in turn
        int left = turret.missiles();
        for (int i = 0; model.has("tipl" + i); i++) {
            int rank = 2 * i;
            model.pose("tipl" + i, part -> part.visible = left > rank);
            model.pose("tipr" + i, part -> part.visible = left > rank + 1);
        }
    }

    /** Doors shut, solid walls around the well, and the eye above the doors: nothing of the head can be seen. */
    private static boolean unseen(TurretControlBlockEntity turret, float progress) {
        return progress == 0 && turret.walled()
                && Minecraft.getInstance().gameRenderer.getMainCamera().getPosition().y > turret.getBlockPos().getY() + ABOVE_DOORS;
    }

    private static void showPlan(TurretControlBlockEntity turret, PoseStack poses, MultiBufferSource buffers) {
        VertexConsumer ghost = new Faded(buffers.getBuffer(Sheets.translucentCullBlockSheet()), 0.75f * (float) GhostBlocks.getBreathingAlpha());
        BlockPos control = turret.getBlockPos();
        int layer = -1;
        for (TurretPlan.Cell cell : turret.plan().cells) {
            if (layer >= 0 && cell.layer() != layer) {
                break;
            }
            BlockPos pos = control.offset(cell.offset());
            var found = turret.getLevel().getBlockState(pos);
            if (cell.matches(found)) {
                continue;
            }
            layer = cell.layer();
            if (found.canBeReplaced()) {
                ghost(cell.state(), cell.offset(), poses, ghost);
            } else {
                Outliner.getInstance().showAABB(pos, new AABB(pos)).colored(0xE0523A).lineWidth(1 / 16f);
            }
        }
    }

    /** Create's own ghosts take the alpha of its placement helper, which is 0 unless the player holds a block it helps with. */
    private static void ghost(BlockState state, BlockPos at, PoseStack poses, VertexConsumer ghost) {
        BlockRenderDispatcher blocks = Minecraft.getInstance().getBlockRenderer();
        poses.pushPose();
        poses.translate(at.getX() + 0.5, at.getY() + 0.5, at.getZ() + 0.5);
        poses.scale(0.85f, 0.85f, 0.85f);
        poses.translate(-0.5, -0.5, -0.5);
        blocks.getModelRenderer().renderModel(poses.last(), ghost, state, blocks.getBlockModel(state), 1, 1, 1,
                LightTexture.FULL_BRIGHT, OverlayTexture.NO_OVERLAY, ModelData.EMPTY, null);
        poses.popPose();
    }

    private record Faded(VertexConsumer to, float alpha) implements VertexConsumer {
        @Override
        public VertexConsumer addVertex(float x, float y, float z) {
            to.addVertex(x, y, z);
            return this;
        }

        @Override
        public VertexConsumer setColor(int red, int green, int blue, int opacity) {
            to.setColor(red, green, blue, (int) (opacity * alpha));
            return this;
        }

        @Override
        public VertexConsumer setUv(float u, float v) {
            to.setUv(u, v);
            return this;
        }

        @Override
        public VertexConsumer setUv1(int u, int v) {
            to.setUv1(u, v);
            return this;
        }

        @Override
        public VertexConsumer setUv2(int u, int v) {
            to.setUv2(u, v);
            return this;
        }

        @Override
        public VertexConsumer setNormal(float x, float y, float z) {
            to.setNormal(x, y, z);
            return this;
        }
    }

    @Override
    public AABB getRenderBoundingBox(TurretControlBlockEntity turret) {
        return turret.getRenderBoundingBox();
    }

    @Override
    public boolean shouldRenderOffScreen(TurretControlBlockEntity turret) {
        return true;
    }

    @Override
    public int getViewDistance() {
        return 160;
    }
}
