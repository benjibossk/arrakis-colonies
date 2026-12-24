package fr.dune.worms.helper;

import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.BlockParticleOption;
import net.minecraft.core.particles.DustParticleOptions;
import net.minecraft.core.particles.ParticleOptions;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;
import org.joml.Vector3f;

/** The sand a worm throws up, made of vanilla particles sent from the server. */
public final class SandEffects {
    private static final double VIEW_DISTANCE = 256;
    private static final DustParticleOptions DUST = new DustParticleOptions(new Vector3f(0.83f, 0.71f, 0.47f), 4f);

    private SandEffects() {
    }

    /** One tick of the plume where the head goes through the surface. */
    public static void burst(ServerLevel level, Vec3 pos, float scale, boolean dust) {
        BlockPos ground = surface(level, pos, 24);
        BlockState sand = level.getBlockState(ground);
        if (sand.isAir()) sand = Blocks.SAND.defaultBlockState();
        double y = ground.getY() + 1.1;
        send(level, new BlockParticleOption(ParticleTypes.DUST_PILLAR, sand), pos.x, y, pos.z, (int) (90 * scale), 2.6 * scale, 0.3, 0.6);
        send(level, new BlockParticleOption(ParticleTypes.BLOCK, sand), pos.x, y + scale, pos.z, (int) (60 * scale), 3 * scale, scale, 0.4);
        if (dust) send(level, DUST, pos.x, y + 2 * scale, pos.z, (int) (40 * scale), 3.5 * scale, 2 * scale, 0);
    }

    /** One tick of the wave a worm pushes and the trail it leaves while it swims half out of the sand. */
    public static void wake(ServerLevel level, Vec3 head, Vec3 way, float scale) {
        Vec3 side = new Vec3(-way.z, 0, way.x);
        for (int i = -2; i <= 2; i++) {
            // a bow wave: the further aside, the further back
            Vec3 at = head.add(way.scale((6 - 3.5 * Math.abs(i)) * scale)).add(side.scale(2.3 * i * scale));
            BlockPos ground = surface(level, at, 12);
            BlockState sand = level.getBlockState(ground);
            if (sand.isAir()) continue;
            double y = ground.getY() + 1.1;
            send(level, new BlockParticleOption(ParticleTypes.DUST_PILLAR, sand), at.x, y, at.z, (int) (5 * scale) + 1, 0.8 * scale, 0.2, 0.25);
            if (i % 2 == 0) send(level, DUST, at.x, y + scale, at.z, 2, 1.2 * scale, 0.6 * scale, 0);
        }
    }

    /** One tick of the spiral that closes on the spot the worm will strike. */
    public static void sinkHole(ServerLevel level, Vec3 pos, int ticksLeft, float scale) {
        double size = 2 * scale * ticksLeft / 30.0;
        for (int angle = 0; angle < 360; angle += 10) {
            double theta = Math.toRadians(angle - 12 * ticksLeft);
            double x = pos.x + size * angle / 20 * Math.cos(theta);
            double z = pos.z + size * angle / 20 * Math.sin(theta);
            BlockPos ground = surface(level, new Vec3(x, pos.y, z), 20);
            BlockState state = level.getBlockState(ground);
            if (state.isAir()) continue;
            send(level, new BlockParticleOption(ParticleTypes.BLOCK, state), x, ground.getY() + 1, z, 1, 0.2, 0, 0);
        }
    }

    /** The shock wave of a hurt worm: a ring of dust that spreads from the head. */
    public static void shockWave(ServerLevel level, Vec3 pos, float scale) {
        send(level, ParticleTypes.SONIC_BOOM, pos.x, pos.y, pos.z, 1, 0, 0, 0);
        for (ServerPlayer player : level.players()) {
            if (player.position().distanceToSqr(pos) > VIEW_DISTANCE * VIEW_DISTANCE) continue;
            for (int angle = 0; angle < 360; angle += 8) {
                double theta = Math.toRadians(angle);
                // a count of 0 turns the offset into a direction
                level.sendParticles(player, ParticleTypes.CLOUD, true, pos.x, pos.y, pos.z, 0,
                        Math.cos(theta), 0.05, Math.sin(theta), 1.6 * scale);
            }
        }
    }

    /** First solid block at or below the point, or going up when the point is buried. */
    private static BlockPos surface(ServerLevel level, Vec3 pos, int range) {
        BlockPos.MutableBlockPos cursor = BlockPos.containing(pos).mutable();
        boolean buried = !level.getBlockState(cursor).isAir();
        for (int i = 0; i < range; i++) {
            cursor.move(0, buried ? 1 : -1, 0);
            boolean air = level.getBlockState(cursor).isAir();
            if (buried && air) return cursor.below();
            if (!buried && !air) return cursor.immutable();
        }
        return cursor.immutable();
    }

    private static void send(ServerLevel level, ParticleOptions particle, double x, double y, double z, int count, double spread, double height, double speed) {
        for (ServerPlayer player : level.players()) {
            if (player.distanceToSqr(x, y, z) <= VIEW_DISTANCE * VIEW_DISTANCE) {
                level.sendParticles(player, particle, true, x, y, z, count, spread, height, spread, speed);
            }
        }
    }
}
