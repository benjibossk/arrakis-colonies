package fr.dune.worms.entity.ride;

import fr.dune.worms.entity.ModEntities;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.syncher.EntityDataAccessor;
import net.minecraft.network.syncher.EntityDataSerializers;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;

/**
 * The sail that takes a rider off the worm: it throws them up, carries them down slowly while they
 * steer with their eyes, and folds by itself on the ground.
 */
public class RideSailEntity extends Entity {
    public static final int OPENING = 8, FOLDING = 10;
    private static final double LIFT = 1.35, AWAY = 0.55, GLIDE = 0.02;
    private static final int LONGEST = 600;

    private static final EntityDataAccessor<Integer> OWNER = SynchedEntityData.defineId(RideSailEntity.class, EntityDataSerializers.INT);
    private static final EntityDataAccessor<Boolean> FOLDED = SynchedEntityData.defineId(RideSailEntity.class, EntityDataSerializers.BOOLEAN);

    /** Ticks since it started to fold, on each side. */
    private int folding;

    public RideSailEntity(EntityType<? extends RideSailEntity> type, Level level) {
        super(type, level);
        noPhysics = true;
        setNoGravity(true);
    }

    /** Throws the player up and to the side, under an opening sail. */
    public static RideSailEntity open(ServerPlayer player) {
        RideSailEntity sail = new RideSailEntity(ModEntities.RIDE_SAIL.get(), player.level());
        sail.entityData.set(OWNER, player.getId());
        sail.setPos(player.position());
        player.level().addFreshEntity(sail);
        // sideways: straight on, the rider would come down in front of the mouth
        double yaw = Math.toRadians(player.getYRot() + 90);
        player.setDeltaMovement(-Math.sin(yaw) * AWAY, LIFT, Math.cos(yaw) * AWAY);
        player.hurtMarked = true;
        player.fallDistance = 0;
        player.level().playSound(null, player.blockPosition(), SoundEvents.PHANTOM_FLAP, SoundSource.PLAYERS, 1f, 0.7f);
        return sail;
    }

    public Player owner() {
        return level().getEntity(entityData.get(OWNER)) instanceof Player player ? player : null;
    }

    /** How far it is open, from 0 to 1. */
    public float openness(float partialTick) {
        float open = Math.min(1, (tickCount + partialTick) / OPENING);
        if (entityData.get(FOLDED)) open *= Math.max(0, 1 - (folding + partialTick) / FOLDING);
        return open;
    }

    @Override
    public void tick() {
        super.tick();
        Player owner = owner();
        if (owner != null) setPos(owner.position());
        if (entityData.get(FOLDED)) {
            folding++;
            if (!level().isClientSide() && folding > FOLDING) discard();
            return;
        }
        if (level().isClientSide()) {
            // the player's own client decides how they move
            if (owner != null && owner.isLocalPlayer() && !owner.onGround() && owner.getDeltaMovement().y < 0) {
                Vec3 look = Vec3.directionFromRotation(0, owner.getYRot());
                owner.addDeltaMovement(look.scale(GLIDE));
            }
            return;
        }
        if (owner == null || !owner.isAlive()) { discard(); return; }
        owner.fallDistance = 0;
        if (tickCount % 20 == 1) owner.addEffect(new MobEffectInstance(MobEffects.SLOW_FALLING, 60, 0, false, false));
        if (tickCount > OPENING && (owner.onGround() || owner.isInWater() || owner.isPassenger()) || tickCount > LONGEST) {
            entityData.set(FOLDED, true);
            level().playSound(null, blockPosition(), SoundEvents.WOOL_PLACE, SoundSource.PLAYERS, 1f, 0.8f);
        }
    }

    @Override
    protected void defineSynchedData(SynchedEntityData.Builder builder) {
        builder.define(OWNER, -1);
        builder.define(FOLDED, false);
    }

    @Override
    protected void readAdditionalSaveData(CompoundTag tag) {}
    @Override
    protected void addAdditionalSaveData(CompoundTag tag) {}
    @Override
    public boolean shouldRenderAtSqrDistance(double distance) { return distance < 160 * 160; }
}
