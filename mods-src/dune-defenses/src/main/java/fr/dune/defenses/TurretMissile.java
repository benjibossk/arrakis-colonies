package fr.dune.defenses;

import java.util.UUID;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.syncher.EntityDataAccessor;
import net.minecraft.network.syncher.EntityDataSerializers;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

/** Follows the foe it was fired at and can hurt nothing else. Stops at the first wall without marking it. Never saved. */
public final class TurretMissile extends Entity {
    private static final EntityDataAccessor<Integer> HOUSE = SynchedEntityData.defineId(TurretMissile.class, EntityDataSerializers.INT);
    private static final double SPEED = 1.3;
    private static final double BEND = Math.toRadians(15);
    private static final int LIFE = 100;

    private Entity target;
    private UUID ship;
    private UUID aim;

    private int lerp;
    private Vec3 lerpTo = Vec3.ZERO;

    public TurretMissile(EntityType<? extends TurretMissile> type, Level level) {
        super(type, level);
        noPhysics = true;
        setNoGravity(true);
    }

    static TurretMissile launch(ServerLevel level, int house, Vec3 at, Vec3 way, Entity target, UUID ship) {
        TurretMissile missile = new TurretMissile(DuneDefenses.MISSILE.get(), level);
        missile.entityData.set(HOUSE, house);
        missile.target = target;
        missile.ship = ship;
        missile.aim = ship != null ? ship : target.getUUID();
        missile.setPos(at);
        missile.setDeltaMovement(way.scale(SPEED));
        return missile;
    }

    public int house() {
        return entityData.get(HOUSE);
    }

    @Override
    protected void defineSynchedData(SynchedEntityData.Builder builder) {
        builder.define(HOUSE, 0);
    }

    @Override
    protected void readAdditionalSaveData(CompoundTag tag) {
    }

    @Override
    protected void addAdditionalSaveData(CompoundTag tag) {
    }

    @Override
    public void tick() {
        super.tick();
        if (level() instanceof ServerLevel world) {
            fly(world);
            return;
        }
        if (lerp > 0) {
            setPos(position().add(lerpTo.subtract(position()).scale(1.0 / lerp--)));
        } else {
            setPos(position().add(getDeltaMovement()));
        }
        Vec3 tail = position().subtract(getDeltaMovement().normalize().scale(0.8));
        level().addParticle(ParticleTypes.SMOKE, tail.x, tail.y, tail.z, 0, 0, 0);
        if (tickCount % 2 == 0) {
            level().addParticle(ParticleTypes.FLAME, tail.x, tail.y, tail.z, 0, 0, 0);
        }
    }

    private void fly(ServerLevel world) {
        AABB box = ship != null ? EnemyShips.of(world).target(world, ship)
                : target != null && target.isAlive() && target.level() == world && AirFoes.isFoe(target)
                ? target.getBoundingBox() : null;
        if (box == null || tickCount > LIFE || aim == null) {
            burst(world, false);
            return;
        }
        Vec3 from = position();
        Vec3 to = box.getCenter().subtract(from).normalize();
        Vec3 way = getDeltaMovement().normalize();
        double[] next = TurretRules.steer(new double[] {way.x, way.y, way.z}, new double[] {to.x, to.y, to.z}, BEND);
        Vec3 step = new Vec3(next[0], next[1], next[2]).scale(SPEED);
        Vec3 there = from.add(step);
        AABB reach = box.inflate(0.6);
        boolean hit = reach.contains(from) || reach.clip(from, there).isPresent();
        if (!hit && world.clip(new ClipContext(from, there, ClipContext.Block.COLLIDER, ClipContext.Fluid.NONE, this))
                .getType() != HitResult.Type.MISS) {
            burst(world, false);
            return;
        }
        setDeltaMovement(step);
        setPos(there);
        if (hit) {
            strike(world);
            burst(world, true);
        }
    }

    private void strike(ServerLevel world) {
        if (ship != null) {
            EnemyShips.of(world).hit(ship);
        } else if (target instanceof LivingEntity) {
            target.hurt(world.damageSources().explosion(this, null), DefenseConfig.DAMAGE.get().floatValue());
        } else {
            target.discard(); // a machine without life points, such as a hunter-seeker
        }
    }

    private void burst(ServerLevel world, boolean hit) {
        world.sendParticles(hit ? ParticleTypes.EXPLOSION : ParticleTypes.LARGE_SMOKE, getX(), getY(), getZ(),
                hit ? 2 : 5, 0.2, 0.2, 0.2, 0.01);
        world.playSound(null, getX(), getY(), getZ(), hit ? SoundEvents.GENERIC_EXPLODE.value() : SoundEvents.FIRE_EXTINGUISH,
                SoundSource.BLOCKS, hit ? 2 : 0.5f, 1.3f);
        discard();
    }

    @Override
    public void onRemovedFromLevel() {
        super.onRemovedFromLevel();
        if (aim != null && level() instanceof ServerLevel world) {
            AirFoes.of(world).landed(aim);
            aim = null;
        }
    }

    @Override
    public void lerpTo(double x, double y, double z, float yRot, float xRot, int steps) {
        lerpTo = new Vec3(x, y, z);
        lerp = Math.max(1, steps);
    }

    @Override
    public boolean isPickable() {
        return false;
    }

    @Override
    public boolean shouldRenderAtSqrDistance(double distance) {
        return distance < 128 * 128;
    }
}
