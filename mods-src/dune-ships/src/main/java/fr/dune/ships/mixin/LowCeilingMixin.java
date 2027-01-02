package fr.dune.ships.mixin;

import dev.ryanhcode.sable.api.math.LevelReusedVectors;
import dev.ryanhcode.sable.sublevel.entity_collision.SubLevelEntityCollision;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.phys.Vec3;
import org.joml.Vector3d;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * A rider stands upright while the deck leans, so in a cabin two blocks high somebody of nearly two blocks is caught
 * between floor and ceiling as soon as a ship dives. Sable pushes them straight up from the floor, but square to the
 * ceiling, which leans: a small step aft on every tick, more than a block for each dive. Somebody who does not walk
 * keeps their place. Players are left alone: at 1.8 blocks they never touch such a ceiling.
 */
@Mixin(value = SubLevelEntityCollision.class, remap = false)
public abstract class LowCeilingMixin {
    private static final double WALKING = 0.003;
    private static final double LEANING = Math.cos(Math.toRadians(2));

    @Inject(method = "collide", at = @At("RETURN"))
    private static void duneShips$keepPlace(Entity entity, Vec3 asked, Vec3 carried, LevelReusedVectors sink,
            CallbackInfoReturnable<SubLevelEntityCollision.CollisionInfo> result) {
        SubLevelEntityCollision.CollisionInfo info = result.getReturnValue();
        if (info.trackingSubLevel == null || !info.verticalCollisionBelow || !(entity instanceof LivingEntity)
                || entity instanceof Player || asked.horizontalDistanceSqr() > WALKING * WALKING) {
            return;
        }
        Vector3d up = info.trackingSubLevel.logicalPose().orientation().transform(new Vector3d(0, 1, 0));
        if (up.y < LEANING) {
            info.motion = new Vec3(asked.x, info.motion.y, asked.z);
        }
    }
}
