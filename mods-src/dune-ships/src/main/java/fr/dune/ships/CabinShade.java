package fr.dune.ships;

import dev.ryanhcode.sable.Sable;
import dev.ryanhcode.sable.companion.math.BoundingBox3d;
import dev.ryanhcode.sable.sublevel.SubLevel;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.Holder;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.effect.MobEffect;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;
import net.neoforged.neoforge.event.tick.PlayerTickEvent;

/**
 * The closed cabin of a ship keeps the heat of the desert out. The blocks of a ship live far away in its plot, so the
 * survival mod sees open sky above a passenger: we look for the hull ourselves, once a second.
 */
final class CabinShade {
    private static final ResourceLocation HEAT_IMMUNITY =
            ResourceLocation.fromNamespaceAndPath("legendarysurvivaloverhaul", "heat_immunity");
    private static final int ROOF_REACH = 8;
    private static final int WALL_REACH = 14;
    /** Out of four: a door or a ramp may stand open. */
    private static final int WALLS_NEEDED = 3;
    /** A little longer than the interval: the shade ends soon after stepping out. */
    private static final int LASTS = 60;

    private CabinShade() {
    }

    static void tick(PlayerTickEvent.Post event) {
        if (!(event.getEntity() instanceof ServerPlayer player) || player.tickCount % 20 != 3
                || player.isCreative() || player.isSpectator()) {
            return;
        }
        Holder<MobEffect> immunity = BuiltInRegistries.MOB_EFFECT.getHolder(HEAT_IMMUNITY).orElse(null);
        if (immunity != null && inCabin(player)) {
            player.addEffect(new MobEffectInstance(immunity, LASTS, 0, true, false, true));
        }
    }

    private static boolean inCabin(ServerPlayer player) {
        Level level = player.level();
        Vec3 eyes = player.getEyePosition();
        // seated, a passenger is already in the plot of the ship
        if (Sable.HELPER.getContaining(level, player.position()) != null) {
            return closedAround(level, BlockPos.containing(eyes));
        }
        for (SubLevel ship : Sable.HELPER.getAllIntersecting(level, new BoundingBox3d(player.getBoundingBox()))) {
            if (closedAround(level, BlockPos.containing(ship.logicalPose().transformPositionInverse(eyes)))) {
                return true;
            }
        }
        return false;
    }

    private static boolean closedAround(Level level, BlockPos head) {
        if (!hull(level, head, Direction.UP, ROOF_REACH)) {
            return false;
        }
        int walls = 0;
        for (Direction side : Direction.Plane.HORIZONTAL) {
            if (hull(level, head, side, WALL_REACH)) {
                walls++;
            }
        }
        return walls >= WALLS_NEEDED;
    }

    private static boolean hull(Level level, BlockPos from, Direction way, int reach) {
        BlockPos.MutableBlockPos at = from.mutable();
        for (int i = 0; i < reach; i++) {
            at.move(way);
            if (!level.getBlockState(at).getCollisionShape(level, at).isEmpty()) {
                return true;
            }
        }
        return false;
    }
}
