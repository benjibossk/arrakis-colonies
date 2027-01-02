package fr.dune.ships.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import dev.ryanhcode.sable.api.sublevel.ClientSubLevelContainer;
import dev.ryanhcode.sable.api.sublevel.SubLevelContainer;
import dev.ryanhcode.sable.companion.math.Pose3dc;
import dev.ryanhcode.sable.sublevel.ClientSubLevel;
import fr.dune.ships.Balloons;
import fr.dune.ships.RigMesh;
import fr.dune.ships.RigView;
import fr.dune.ships.ShipDefinition;
import fr.dune.ships.ShipNetwork;
import fr.dune.ships.WingFlight;
import fr.dune.ships.WingMotion;
import java.util.List;
import java.util.Optional;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.client.renderer.texture.TextureAtlas;
import net.minecraft.client.renderer.texture.TextureAtlasSprite;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.client.event.RenderLevelStageEvent;
import org.joml.Quaternionf;
import org.joml.Vector3d;
import org.joml.Vector3f;

/**
 * The moving parts of the ships, drawn on the very pose their hull is drawn with this frame. They are no blocks: nothing
 * collides with them and the server never computes them.
 */
final class RigRenderer {
    private static final RenderType SOLID = RenderType.entitySolid(TextureAtlas.LOCATION_BLOCKS);
    private static final RenderType TRAIL = RenderType.entityTranslucent(TextureAtlas.LOCATION_BLOCKS);
    /** Distances, in blocks: longer pieces and no trail from the first, nothing at all from the second. */
    private static final double FAR = 96;
    private static final double GONE = 384;
    private static final double[] LAGS = {0.09, 0.18};
    private static final int[] ALPHAS = {90, 45};

    /** Balloons are tall: coarser from the first distance, gone from the second. */
    private static final double TALL_FAR = 160;
    private static final double TALL_GONE = 768;
    /** Blocks of cloth in the height of the texture. */
    private static final double CLOTH = 11;

    private static final int BEAT_TICKS = 5;
    private static final int DIVE_TICKS = 24;
    private static final int GAS_TICKS = 8;
    private static final double HEARD = 48;

    private static long last;
    private static int clock;

    private RigRenderer() {
    }

    static void render(RenderLevelStageEvent event) {
        if (RigView.isEmpty() || event.getStage() != RenderLevelStageEvent.Stage.AFTER_ENTITIES) {
            return;
        }
        Minecraft client = Minecraft.getInstance();
        ClientLevel level = client.level;
        ClientSubLevelContainer ships = level == null ? null : SubLevelContainer.getContainer(level);
        if (ships == null) {
            return;
        }
        long now = System.nanoTime();
        double seconds = client.isPaused() ? 0 : Math.min(0.25, (now - last) / 1.0E9);
        last = now;
        WingMotion.Style style = ShipConfig.WING_MOTION.get();
        MultiBufferSource.BufferSource buffers = client.renderBuffers().bufferSource();
        Vec3 eye = event.getCamera().getPosition();
        for (RigView.Held held : RigView.held()) {
            ShipNetwork.Rig rig = held.rig();
            Optional<ShipDefinition> def = level.registryAccess().registry(ShipDefinition.REGISTRY).map(r -> r.get(rig.ship()));
            if (def.isEmpty() || !(ships.getSubLevel(rig.craft()) instanceof ClientSubLevel craft) || craft.isRemoved()) {
                continue;
            }
            Placed placed = new Placed(level, event.getPoseStack().last(), eye, craft.renderPose(), rig, def.get().helm());
            double distance = Math.sqrt(placed.helm.distanceToSqr(eye));
            if (rig.wings() >= 0 && def.get().wings().isPresent()) {
                ShipDefinition.Wings wings = def.get().wings().get();
                held.wings.move(seconds, held.phase(), rig.effort(), style);
                double reach = wings.length() + 48;
                if (distance < GONE && event.getFrustum().isVisible(AABB.ofSize(placed.helm, reach * 2, reach * 2, reach * 2))) {
                    blades(buffers, placed, held.wings, wings, distance > FAR);
                }
            }
            if (def.get().balloons().isPresent()) {
                ShipDefinition.Lift lift = def.get().balloons().get();
                held.lift.move(seconds, rig.lifted(), lift.inflate(), lift.deflate());
                if (held.lift.filled() > 0 && distance < TALL_GONE) {
                    balloons(buffers, placed, held.lift, lift, event, distance > TALL_FAR);
                }
            }
        }
        buffers.endBatch(SOLID);
        buffers.endBatch(TRAIL);
    }

    private static void balloons(MultiBufferSource.BufferSource buffers, Placed placed, Balloons gas, ShipDefinition.Lift lift,
            RenderLevelStageEvent event, boolean far) {
        Vec3 middle = lift.middle();
        double reach = lift.length() + lift.radius() * 2 + lift.lean() * 2;
        if (!event.getFrustum().isVisible(AABB.ofSize(placed.world(middle.add(0, lift.length() / 2, 0)), reach, reach, reach))) {
            return;
        }
        RenderType cloth = RenderType.entitySolid(lift.canvas());
        VertexConsumer out = buffers.getBuffer(cloth);
        for (int i = 0; i < lift.roots().size(); i++) {
            Vec3 root = lift.roots().get(i);
            Vec3 away = root.subtract(middle).multiply(1, 0, 1).normalize();
            placed.root(root);
            Balloons.balloon(placed.canvas(out), gas.filled(), gas.clock(), away.x, away.z, lift.length(), lift.radius(),
                    lift.lean(), far ? Balloons.FAR_RINGS : Balloons.RINGS, far ? Balloons.FAR_SIDES : Balloons.SIDES, i * 1.7);
        }
        buffers.endBatch(cloth);
    }

    /** The beat of the blades, and the rush of a dive, heard from around the ship. */
    static void sound(ClientTickEvent.Post event) {
        Minecraft client = Minecraft.getInstance();
        ClientLevel level = client.level;
        if (RigView.isEmpty() || level == null || client.player == null || client.isPaused()) {
            return;
        }
        ClientSubLevelContainer ships = SubLevelContainer.getContainer(level);
        clock++;
        for (RigView.Held held : RigView.held()) {
            ShipNetwork.Rig rig = held.rig();
            if (ships == null || !(ships.getSubLevel(rig.craft()) instanceof ClientSubLevel craft)) {
                continue;
            }
            double gas = held.lift.filled();
            if (rig.wings() < 0) {
                if (clock % GAS_TICKS == 0 && (rig.lifted() ? gas < 1 : gas > 0)) {
                    // burners that roar, then gas let out
                    Vector3d roof = craft.renderPose().transformPosition(new Vector3d(rig.helm().getX() + 0.5,
                            rig.helm().getY() + 7, rig.helm().getZ() + 0.5));
                    if (client.player.distanceToSqr(roof.x, roof.y, roof.z) < 4 * HEARD * HEARD) {
                        level.playLocalSound(roof.x, roof.y, roof.z, rig.lifted() ? SoundEvents.BLAZE_SHOOT : SoundEvents.FIRE_EXTINGUISH,
                                SoundSource.BLOCKS, rig.lifted() ? 4 : 2, 0.5F, false);
                    }
                }
                continue;
            }
            boolean beats = held.phase() == WingFlight.Phase.BEATING || held.phase() == WingFlight.Phase.UNFOLDING;
            boolean dives = held.phase() == WingFlight.Phase.DIVING;
            if (!beats && !dives || clock % (beats ? BEAT_TICKS : DIVE_TICKS) != 0) {
                continue;
            }
            Vector3d at = new Vector3d(rig.helm().getX() + 0.5, rig.helm().getY() + 2, rig.helm().getZ() + 0.5);
            craft.renderPose().transformPosition(at);
            if (client.player.distanceToSqr(at.x, at.y, at.z) < HEARD * HEARD) {
                level.playLocalSound(at.x, at.y, at.z, beats ? SoundEvents.ENDER_DRAGON_FLAP : SoundEvents.PHANTOM_SWOOP,
                        SoundSource.BLOCKS, beats ? 0.5F + 0.15F * rig.effort() : 1.2F, beats ? 1.5F + 0.1F * rig.effort() : 0.6F, false);
            }
        }
    }

    private static void blades(MultiBufferSource buffers, Placed placed, WingMotion motion, ShipDefinition.Wings wings,
            boolean far) {
        TextureAtlasSprite[] sprites = {sprite(wings.vane()), sprite(wings.spar())};
        List<ShipDefinition.Blade> blades = wings.blades();
        for (int i = 0; i < blades.size(); i++) {
            ShipDefinition.Blade blade = blades.get(i);
            WingMotion.Pose pose = pose(motion, i, wings.length(), blade, 0);
            for (int side = -1; side <= 1; side += 2) {
                Vec3 at = side > 0 ? blade.at() : new Vec3(2 * wings.axis() - blade.at().x, blade.at().y, blade.at().z);
                placed.root(at);
                RigMesh.blade(placed.to(buffers.getBuffer(SOLID), sprites, 255), pose, wings.length(), wings.chord(), side,
                        far ? 5 : 2, false);
            }
        }
        if (far || !motion.blurred()) {
            return;
        }
        for (int i = 0; i < blades.size(); i++) {
            ShipDefinition.Blade blade = blades.get(i);
            for (int lag = 0; lag < LAGS.length; lag++) {
                WingMotion.Pose pose = pose(motion, i, wings.length(), blade, LAGS[lag]);
                for (int side = -1; side <= 1; side += 2) {
                    placed.root(side > 0 ? blade.at() : new Vec3(2 * wings.axis() - blade.at().x, blade.at().y, blade.at().z));
                    RigMesh.blade(placed.to(buffers.getBuffer(TRAIL), sprites, ALPHAS[lag]), pose, wings.length(),
                            wings.chord(), side, 4, true);
                }
            }
        }
    }

    private static WingMotion.Pose pose(WingMotion motion, int index, double length, ShipDefinition.Blade blade, double back) {
        return motion.pose(index, length, blade.spread().sweep(), blade.spread().lift(), blade.folded().sweep(),
                blade.folded().lift(), blade.dive().sweep(), blade.dive().lift(), back);
    }

    private static TextureAtlasSprite sprite(Block block) {
        return Minecraft.getInstance().getBlockRenderer().getBlockModelShaper().getParticleIcon(block.defaultBlockState());
    }

    /** Takes a point of the structure, as the definition gives it, to where it is drawn. */
    private static final class Placed {
        private final ClientLevel level;
        private final PoseStack.Pose stack;
        private final Vec3 eye;
        private final Pose3dc pose;
        private final ShipNetwork.Rig rig;
        private final BlockPos helmLocal;
        /** From the axes of the structure to those of the world. */
        private final Quaternionf turn;
        final Vec3 helm;
        private float x;
        private float y;
        private float z;
        private final Vector3f corner = new Vector3f();
        private final Vector3f normal = new Vector3f();
        private final BlockPos.MutableBlockPos place = new BlockPos.MutableBlockPos();

        private Placed(ClientLevel level, PoseStack.Pose stack, Vec3 eye, Pose3dc pose, ShipNetwork.Rig rig, BlockPos helmLocal) {
            this.level = level;
            this.stack = stack;
            this.eye = eye;
            this.pose = pose;
            this.rig = rig;
            this.helmLocal = helmLocal;
            this.turn = new Quaternionf(pose.orientation()).rotateY((float) Math.toRadians(180 - rig.front().toYRot()));
            this.helm = world(Vec3.atCenterOf(helmLocal));
        }

        private Vec3 world(Vec3 at) {
            double dx = at.x - helmLocal.getX() - 0.5, dz = at.z - helmLocal.getZ() - 0.5;
            Direction front = rig.front();
            Direction right = front.getClockWise();
            // x of the structure is the right of the ship, z its back
            Vector3d plot = new Vector3d(rig.helm().getX() + 0.5 + right.getStepX() * dx - front.getStepX() * dz,
                    rig.helm().getY() + at.y - helmLocal.getY(),
                    rig.helm().getZ() + 0.5 + right.getStepZ() * dx - front.getStepZ() * dz);
            pose.transformPosition(plot);
            return new Vec3(plot.x, plot.y, plot.z);
        }

        void root(Vec3 at) {
            Vec3 world = world(at);
            x = (float) (world.x - eye.x);
            y = (float) (world.y - eye.y);
            z = (float) (world.z - eye.z);
        }

        Balloons.Canvas canvas(VertexConsumer out) {
            return (corners, normals, cloth) -> {
                int light = 0;
                for (int i = 0; i < 4; i++) {
                    turn.transform(corner.set((float) corners[i * 3], (float) corners[i * 3 + 1], (float) corners[i * 3 + 2]));
                    turn.transform(normal.set((float) normals[i * 3], (float) normals[i * 3 + 1], (float) normals[i * 3 + 2]));
                    float px = x + corner.x, py = y + corner.y, pz = z + corner.z;
                    if (i == 0) {
                        light = LevelRenderer.getLightColor(level, place.set(px + eye.x, py + eye.y, pz + eye.z));
                    }
                    out.addVertex(stack, px, py, pz)
                            .setColor(255, 255, 255, 255)
                            .setUv((float) cloth[i * 2], (float) (-cloth[i * 2 + 1] / CLOTH))
                            .setOverlay(OverlayTexture.NO_OVERLAY)
                            .setLight(light)
                            .setNormal(stack, normal.x, normal.y, normal.z);
                }
            };
        }

        RigMesh.Sink to(VertexConsumer out, TextureAtlasSprite[] sprites, int alpha) {
            return (material, corners, nx, ny, nz, u, v) -> {
                TextureAtlasSprite sprite = sprites[material];
                turn.transform(normal.set((float) nx, (float) ny, (float) nz));
                float du = (float) Math.min(1, u), dv = (float) Math.min(1, v);
                int light = 0;
                for (int i = 0; i < 4; i++) {
                    turn.transform(corner.set((float) corners[i * 3], (float) corners[i * 3 + 1], (float) corners[i * 3 + 2]));
                    float px = x + corner.x, py = y + corner.y, pz = z + corner.z;
                    if (i == 0) {
                        light = LevelRenderer.getLightColor(level, place.set(px + eye.x, py + eye.y, pz + eye.z));
                    }
                    out.addVertex(stack, px, py, pz)
                            .setColor(255, 255, 255, alpha)
                            .setUv(sprite.getU(i < 2 ? 0 : du), sprite.getV(i == 0 || i == 3 ? 0 : dv))
                            .setOverlay(OverlayTexture.NO_OVERLAY)
                            .setLight(light)
                            .setNormal(stack, normal.x, normal.y, normal.z);
                }
            };
        }
    }
}
