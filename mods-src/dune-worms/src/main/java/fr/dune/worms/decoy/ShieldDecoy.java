package fr.dune.worms.decoy;

import fr.dune.worms.entity.IK.worm.WormChainEntity;
import fr.dune.worms.entity.IK.worm.WormSize;
import fr.dune.worms.entity.ModEntities;
import fr.dune.worms.helper.BiomeHelper;
import fr.dune.worms.water.WaterGrid;
import net.minecraft.core.BlockPos;
import net.minecraft.core.GlobalPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.tags.BlockTags;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;

import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * A shield buried in the sand and left humming: it draws one worm, enraged, to where it lies, whoever
 * stands there. The modpack script (kubejs/server_scripts/dune_lure.js) keeps the block and beats it here
 * once a second; a decoy that is no longer beaten is silent after two seconds.
 */
public final class ShieldDecoy {
    /** How far a hum reaches a worm, in blocks. */
    private static final double REACH = 250;
    /** A worm called by the hum surfaces this far: it is seen swimming long before it arrives. */
    private static final double FAR = 140;
    /** Beats without any worm before one is called. */
    private static final int CALL_AFTER = 10;
    private static final Map<GlobalPos, Hum> HUMMING = new HashMap<>();

    private static final class Hum {
        long last;
        int alone;
    }

    private ShieldDecoy() {
    }

    private static void forget(long now) {
        HUMMING.values().removeIf(h -> h.last > now || now - h.last > 40);
    }

    /** Does a decoy hum at this spot (the centre of its block)? */
    public static boolean humming(Level level, Vec3 spot) {
        forget(level.getGameTime());
        return HUMMING.containsKey(GlobalPos.of(level.dimension(), BlockPos.containing(spot.x, spot.y, spot.z)));
    }

    /** The worm has it: the block goes, and the hum with it at once. */
    public static void swallow(Level level, BlockPos pos) {
        HUMMING.remove(GlobalPos.of(level.dimension(), pos));
        level.destroyBlock(pos, false);
    }

    /** Does a decoy hum between min and max blocks (horizontally) of x, z? Asked by the harvest. */
    public static boolean runningBetween(Level level, double x, double z, double min, double max) {
        forget(level.getGameTime());
        for (GlobalPos at : HUMMING.keySet()) {
            if (at.dimension() != level.dimension()) continue;
            double dx = at.pos().getX() - x, dz = at.pos().getZ() - z;
            double d = dx * dx + dz * dz;
            if (d >= min * min && d <= max * max) return true;
        }
        return false;
    }

    /** One second of humming. True when a worm is on its way to it. */
    public static boolean beat(ServerLevel level, int x, int y, int z) {
        long now = level.getGameTime();
        forget(now);
        BlockPos pos = new BlockPos(x, y, z);
        Hum hum = HUMMING.computeIfAbsent(GlobalPos.of(level.dimension(), pos), p -> new Hum());
        hum.last = now;
        Vec3 spot = pos.getCenter();
        List<WormChainEntity> worms = level.getEntitiesOfClass(WormChainEntity.class, new AABB(pos).inflate(REACH, 200, REACH));
        worms.sort(Comparator.comparingDouble(w -> w.position().distanceToSqr(spot)));
        // the one already coming keeps it, else the nearest that is free: one worm for one decoy
        for (WormChainEntity worm : worms) {
            if (worm.isDrawnTo(spot)) {
                worm.provoke(spot);
                return true;
            }
        }
        for (WormChainEntity worm : worms) if (worm.provoke(spot)) return true;
        if (++hum.alone < CALL_AFTER) return false;
        hum.alone = 0;
        return call(level, spot);
    }

    private static boolean call(ServerLevel level, Vec3 spot) {
        double first = level.random.nextDouble() * Math.PI * 2;
        for (double far = FAR; far >= 60; far -= 20) {
            for (int i = 0; i < 8; i++) {
                double a = first + i * Math.PI / 4;
                BlockPos at = BlockPos.containing(spot.x + Math.cos(a) * far, spot.y, spot.z + Math.sin(a) * far);
                if (!level.isPositionEntityTicking(at) || !BiomeHelper.isDesertBiome(level, at)) continue;
                if (WaterGrid.closed(level.dimension().location().toString(), at.getX(), at.getZ())) continue;
                int ground = level.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, at.getX(), at.getZ());
                if (!level.getBlockState(new BlockPos(at.getX(), ground - 1, at.getZ())).is(BlockTags.SAND)) continue;
                WormChainEntity worm = new WormChainEntity(ModEntities.WORM_CHAIN.get(), level);
                WormSize size = WormSize.random(level.random);
                worm.setWormSize(size);
                worm.moveTo(new Vec3(at.getX() + 0.5, ground - 5 * Math.max(1, size.scale), at.getZ() + 0.5));
                worm.arriveSwimming();
                if (!level.addFreshEntity(worm)) return false;
                worm.playSpawnSound();
                return worm.provoke(spot);
            }
        }
        return false;
    }
}
