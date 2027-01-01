package fr.dune.ships;

import dev.ryanhcode.sable.api.SubLevelAssemblyHelper;
import dev.ryanhcode.sable.api.physics.constraint.FixedConstraintConfiguration;
import dev.ryanhcode.sable.api.physics.constraint.FreeConstraintConfiguration;
import dev.ryanhcode.sable.api.physics.constraint.PhysicsConstraintHandle;
import dev.ryanhcode.sable.api.physics.handle.RigidBodyHandle;
import dev.ryanhcode.sable.api.sublevel.SubLevelContainer;
import dev.ryanhcode.sable.companion.math.BoundingBox3i;
import dev.ryanhcode.sable.companion.math.BoundingBox3ic;
import dev.ryanhcode.sable.companion.math.Pose3dc;
import dev.ryanhcode.sable.sublevel.ServerSubLevel;
import dev.ryanhcode.sable.sublevel.system.SubLevelPhysicsSystem;
import it.unimi.dsi.fastutil.longs.Long2IntMap;
import it.unimi.dsi.fastutil.longs.Long2IntOpenHashMap;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.tags.BlockTags;
import net.minecraft.util.Mth;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import net.neoforged.neoforge.common.Tags;
import org.jetbrains.annotations.Nullable;
import org.joml.Quaterniond;
import org.joml.Quaterniondc;
import org.joml.Vector3d;
import org.joml.Vector3dc;

/**
 * What a carrier holds under its hull: another craft, tied to it at a fixed place. The tie itself is not saved, only
 * where it goes: it is made again when both are loaded, and Sable loads them together because the helm names the cargo.
 */
final class Cargo {
    /** A load on its way up: speeds in blocks and radians per second, and how high it goes before it turns. */
    private static final double HOIST = 2;
    private static final double HOIST_TURN = 0.35;
    private static final double CLEAR = 2.5;
    private static final double GAP = 0.25;
    /** Sand and rock in the lowest layers of a box are the ground, not the machine. */
    private static final int GROUND = 3;
    /** After a minute it is held where it is. */
    private static final double HOIST_LIMIT = 60;

    final UUID id;
    /** Name given by the script that offered it; empty for the test command. */
    final String key;
    /** The same point, in the plot of the carrier and in the plot of the cargo. */
    private final Vector3d at;
    private final Vector3d own;
    private final Quaterniond turn;
    @Nullable
    private PhysicsConstraintHandle tie;
    /** Still coming up to its place. */
    private boolean winching;
    /** Left where it is until the carrier stands upright. */
    private boolean waiting;
    private double hoisted;
    private double startY = Double.NaN;

    private Cargo(UUID id, String key, Vector3d at, Vector3d own, Quaterniond turn) {
        this.id = id;
        this.key = key;
        this.at = at;
        this.own = own;
        this.turn = turn;
    }

    /** Takes the cargo where it is now. */
    static Cargo of(ServerSubLevel carrier, ServerSubLevel load, String key) {
        Pose3dc under = load.logicalPose();
        Pose3dc over = carrier.logicalPose();
        return new Cargo(load.getUniqueId(), key, over.transformPositionInverse(under.position(), new Vector3d()),
                new Vector3d(under.rotationPoint()),
                new Quaterniond(over.orientation()).conjugate().mul(under.orientation()));
    }

    /**
     * Takes the cargo where it is now, but level: a carrier always rights itself, and a load tied to a leaning one would
     * lean for good. Until then the load waits.
     */
    static Cargo level(ServerSubLevel carrier, ServerSubLevel load, String key) {
        Pose3dc under = load.logicalPose();
        Pose3dc over = carrier.logicalPose();
        Quaterniond back = new Quaterniond().rotateY(-heading(over.orientation()));
        Vector3d at = back.transform(new Vector3d(under.position()).sub(over.position())).add(over.rotationPoint());
        Cargo cargo = new Cargo(load.getUniqueId(), key, at, new Vector3d(under.rotationPoint()),
                back.rotateY(heading(under.orientation())));
        cargo.winching = lean(over.orientation()) > CargoRules.UPRIGHT || lean(under.orientation()) > CargoRules.UPRIGHT;
        cargo.waiting = cargo.winching;
        return cargo;
    }

    private static double heading(Quaterniondc turn) {
        return CargoRules.heading(turn.x(), turn.y(), turn.z(), turn.w());
    }

    private static double lean(Quaterniondc turn) {
        return CargoRules.lean(turn.x(), turn.y(), turn.z(), turn.w());
    }

    /**
     * Takes the cargo to the place where it hangs best: middle under middle, its long side along the carrier, by the
     * shorter turn, and as high as the two shapes allow.
     *
     * @param cable blocks left between the two; less when the load is already close, for it must leave the ground
     */
    static Cargo winch(ServerSubLevel carrier, ServerSubLevel load, Direction front, double cable, String key) {
        Quaterniond now = new Quaterniond(carrier.logicalPose().orientation()).conjugate()
                .mul(load.logicalPose().orientation());
        Vector3d side = now.transform(new Vector3d(1, 0, 0));
        double yaw = Math.atan2(-side.z, side.x);
        BoundingBox3ic box = load.getPlot().getBoundingBox();
        boolean alongX = box.maxX() - box.minX() > box.maxZ() - box.minZ();
        int odd = alongX == (front.getAxis() == Direction.Axis.X) ? 0 : 1;
        int quarters = odd + 2 * (int) Math.round((yaw / (Math.PI / 2) - odd) / 2);
        Quaterniond turn = new Quaterniond().rotateY(quarters * Math.PI / 2);

        Vector3d own = new Vector3d(load.logicalPose().rotationPoint());
        Vector3d at = new Vector3d(carrier.logicalPose().rotationPoint());
        double room = Double.POSITIVE_INFINITY;
        Long2IntMap hull = edge(carrier, true);
        for (Long2IntMap.Entry top : edge(load, false).long2IntEntrySet()) {
            Vector3d spot = turn.transform(new Vector3d(BlockPos.getX(top.getLongKey()) + 0.5 - own.x, 0,
                    BlockPos.getZ(top.getLongKey()) + 0.5 - own.z)).add(at);
            for (int i = 0; i < 4; i++) {
                long column = BlockPos.asLong(Mth.floor(spot.x + (i % 2 == 0 ? -0.45 : 0.45)), 0,
                        Mth.floor(spot.z + (i < 2 ? -0.45 : 0.45)));
                if (hull.containsKey(column)) {
                    room = Math.min(room, hull.get(column) - (top.getIntValue() + 1 - own.y));
                }
            }
        }
        double here = carrier.logicalPose().transformPositionInverse(load.logicalPose().position(), new Vector3d()).y;
        at.y = Double.isInfinite(room) ? at.y - 10 : Math.min(room - GAP, Math.max(room - GAP - cable, here + CLEAR));
        Cargo cargo = new Cargo(load.getUniqueId(), key, at, own, turn);
        cargo.winching = true;
        return cargo;
    }

    /** Lowest or highest block of each column of a craft. */
    static Long2IntMap edge(ServerSubLevel craft, boolean lowest) {
        Long2IntMap edge = new Long2IntOpenHashMap();
        BoundingBox3ic box = craft.getPlot().getBoundingBox();
        for (BlockPos pos : BlockPos.betweenClosed(box.minX(), box.minY(), box.minZ(), box.maxX(), box.maxY(),
                box.maxZ())) {
            if (!craft.getLevel().getBlockState(pos).isAir()) {
                long column = BlockPos.asLong(pos.getX(), 0, pos.getZ());
                int y = pos.getY();
                edge.merge(column, y, lowest ? Math::min : Math::max);
            }
        }
        return edge;
    }

    /** Where a point of the plot of the cargo comes in the plot of the carrier, once it hangs in its place. */
    Vector3d inCarrier(Vector3d point) {
        return turn.transform(new Vector3d(point).sub(own)).add(at);
    }

    boolean winching() {
        return winching;
    }

    /** How far the load is from the place it is tied to, in blocks. */
    double off(ServerSubLevel carrier, ServerSubLevel load) {
        return carrier.logicalPose().transformPosition(at, new Vector3d())
                .distance(load.logicalPose().transformPosition(own, new Vector3d()));
    }

    /**
     * Turns the machine in a box into a craft of its own, but not the ground, nor what stands apart from the machine:
     * that stays in the world. Null when nothing is left.
     */
    @Nullable
    static ServerSubLevel lift(ServerLevel level, BoundingBox box) {
        List<int[]> found = new ArrayList<>();
        for (BlockPos pos : BlockPos.betweenClosed(box.minX(), box.minY(), box.minZ(), box.maxX(), box.maxY(),
                box.maxZ())) {
            BlockState state = level.getBlockState(pos);
            boolean ground = pos.getY() < box.minY() + GROUND && (state.is(BlockTags.SAND) || state.is(BlockTags.DIRT)
                    || state.is(Tags.Blocks.SANDSTONE_BLOCKS) || state.is(BlockTags.BASE_STONE_OVERWORLD));
            if (!state.isAir() && !ground) {
                found.add(new int[] {pos.getX(), pos.getY(), pos.getZ()});
            }
        }
        List<BlockPos> blocks = new ArrayList<>();
        for (int[] block : CargoRules.largest(found)) {
            blocks.add(new BlockPos(block[0], block[1], block[2]));
        }
        if (blocks.isEmpty()) {
            return null;
        }
        ServerSubLevel load = SubLevelAssemblyHelper.assembleBlocks(level, box.getCenter(), blocks,
                BoundingBox3i.from(blocks));
        load.setName(Lifts.CARGO);
        return load;
    }

    @Nullable
    ServerSubLevel craft(ServerLevel level) {
        SubLevelContainer container = SubLevelContainer.getContainer(level);
        return container != null && container.getSubLevel(id) instanceof ServerSubLevel load && !load.isRemoved()
                ? load : null;
    }

    /**
     * Once per physics step. The drive of the carrier also carries the weight of the cargo: both get the speed of one
     * rigid body, so the tie has only the small errors left to correct.
     *
     * @param speed  speed of the carrier after this step
     * @param spin   its turning speed after this step
     * @param weight what gravity adds in this step
     */
    void carry(ServerSubLevel carrier, ServerSubLevel load, Vector3dc speed, Vector3dc spin, Vector3dc weight, double step) {
        Vector3d hoist = new Vector3d();
        Vector3d swing = new Vector3d();
        waiting = waiting && CargoRules.waits(lean(carrier.logicalPose().orientation()), hoisted, HOIST_LIMIT);
        if (waiting) {
            hoisted += step;
        } else if (winching) {
            hoist(carrier, load, hoist, swing, step);
        }
        tie(carrier, load);
        RigidBodyHandle handle = RigidBodyHandle.of(load);
        if (handle == null || !handle.isValid()) {
            return;
        }
        if (waiting) {
            handle.addLinearAndAngularVelocity(handle.getLinearVelocity(new Vector3d()).add(weight).negate(),
                    handle.getAngularVelocity(new Vector3d()).negate());
            return;
        }
        Vector3d arm = new Vector3d(load.logicalPose().position()).sub(carrier.logicalPose().position());
        Vector3d linear = new Vector3d(spin).cross(arm).add(speed).add(hoist)
                .sub(handle.getLinearVelocity(new Vector3d())).sub(weight);
        Vector3d angular = new Vector3d(spin).add(swing).sub(handle.getAngularVelocity(new Vector3d()));
        handle.addLinearAndAngularVelocity(linear, angular);
    }

    /** How fast the load comes to its place: straight up first, then it turns and slides under the hull. */
    private void hoist(ServerSubLevel carrier, ServerSubLevel load, Vector3d move, Vector3d swing, double step) {
        Pose3dc over = carrier.logicalPose();
        Pose3dc under = load.logicalPose();
        Vector3d way = over.transformPosition(at, new Vector3d())
                .sub(under.transformPosition(own, new Vector3d()));
        Quaterniond left = new Quaterniond(over.orientation()).mul(turn)
                .mul(new Quaterniond(under.orientation()).conjugate());
        if (left.w < 0) {
            left.set(-left.x, -left.y, -left.z, -left.w);
        }
        Vector3d around = new Vector3d(left.x, left.y, left.z);
        double angle = 2 * Math.atan2(around.length(), left.w);
        hoisted += step;
        if (way.length() < 0.12 && angle < 0.02 || hoisted > HOIST_LIMIT) {
            if (hoisted > HOIST_LIMIT) {
                Cargo here = of(carrier, load, key);
                at.set(here.at);
                own.set(here.own);
                turn.set(here.turn);
            }
            release();
            winching = false;
            return;
        }
        double y = under.position().y();
        if (Double.isNaN(startY)) {
            startY = y;
        }
        double fastest = HOIST * Math.min(1, hoisted / 1.5);
        double high = way.y;
        way.mul(1.5);
        if (y - startY < CLEAR && high > 0.5) {
            move.set(0, Math.min(way.y, fastest), 0);
            return;
        }
        double sideways = Math.hypot(way.x, way.z);
        double slow = sideways > fastest ? fastest / sideways : 1;
        move.set(way.x * slow, Mth.clamp(way.y, -fastest, fastest), way.z * slow);
        if (angle > 1.0E-4) {
            swing.set(around.normalize(Math.min(angle * 1.5, HOIST_TURN)));
        }
    }

    void tie(ServerSubLevel carrier, ServerSubLevel load) {
        if (tie != null && tie.isValid()) {
            return;
        }
        var pipeline = SubLevelPhysicsSystem.require(carrier.getLevel()).getPipeline();
        // a free tie holds nothing: it is there so that the two do not collide on the way up
        tie = winching
                ? pipeline.addConstraint(carrier, load,
                        new FreeConstraintConfiguration(new Vector3d(at), new Vector3d(own), new Quaterniond(turn)))
                : pipeline.addConstraint(carrier, load,
                        new FixedConstraintConfiguration(new Vector3d(at), new Vector3d(own), new Quaterniond(turn)));
        if (tie != null) {
            tie.setContactsEnabled(false);
        }
    }

    void release() {
        if (tie != null && tie.isValid()) {
            tie.remove();
        }
        tie = null;
    }

    CompoundTag save() {
        CompoundTag tag = new CompoundTag();
        tag.putUUID("Id", id);
        tag.putString("Key", key);
        tag.putBoolean("Winching", winching);
        double[] all = {at.x, at.y, at.z, own.x, own.y, own.z, turn.x, turn.y, turn.z, turn.w};
        for (int i = 0; i < all.length; i++) {
            tag.putDouble("V" + i, all[i]);
        }
        return tag;
    }

    @Nullable
    static Cargo load(CompoundTag tag) {
        if (!tag.hasUUID("Id")) {
            return null;
        }
        double[] v = new double[10];
        for (int i = 0; i < v.length; i++) {
            v[i] = tag.getDouble("V" + i);
        }
        Cargo cargo = new Cargo(tag.getUUID("Id"), tag.getString("Key"), new Vector3d(v[0], v[1], v[2]), new Vector3d(v[3], v[4], v[5]),
                new Quaterniond(v[6], v[7], v[8], v[9]));
        cargo.winching = tag.getBoolean("Winching");
        return cargo;
    }
}
