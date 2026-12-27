package fr.dune.worms.entity.IK.worm;

import fr.dune.worms.entity.IK.AbstractIKSegment;
import fr.dune.worms.config.ServerConfigs;
import fr.dune.worms.registry.common.DamageTypesRegistry;
import net.minecraft.commands.arguments.EntityAnchorArgument;
import net.minecraft.core.registries.Registries;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.network.syncher.EntityDataAccessor;
import net.minecraft.world.entity.EntityDimensions;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.Pose;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.FireworkRocketEntity;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import software.bernie.geckolib.animatable.GeoEntity;
import software.bernie.geckolib.animatable.GeoAnimatable;
import software.bernie.geckolib.animatable.instance.AnimatableInstanceCache;
import software.bernie.geckolib.animatable.instance.SingletonAnimatableInstanceCache;
import software.bernie.geckolib.animation.AnimatableManager;
import software.bernie.geckolib.animation.AnimationController;
import software.bernie.geckolib.animation.AnimationState;
import software.bernie.geckolib.animation.PlayState;

import java.util.List;
import java.util.UUID;

public class WormSegment extends AbstractIKSegment implements GeoEntity {
    private AnimatableInstanceCache cache = new SingletonAnimatableInstanceCache(this);
    private UUID ownerEntityUUID;
    private WormChainEntity owner;
    private DamageSource dmgSource;

    public WormSegment(EntityType<?> pEntityType, Level pLevel) {
        super(pEntityType, pLevel);
    }

    @Override
    public void tick() {
        super.tick();
        if (owner == null) owner = getOwner();
        this.lookAt(EntityAnchorArgument.Anchor.FEET, this.position().add(this.getDirectionVector()));
        if (this.level().isClientSide() || isPosed()) return;
        if (dmgSource == null) {
            dmgSource = new DamageSource(this.level().registryAccess().registryOrThrow(Registries.DAMAGE_TYPE).getHolderOrThrow(DamageTypesRegistry.WORM));
        }

        // collisions & deal damage & kb
        List<Entity> collidingEntities = level().getEntities(this, this.getBoundingBox());
        for (int i = 0; i < collidingEntities.size(); i++) {
            if (collidingEntities.get(i) instanceof ServerPlayer) {
                ServerPlayer player = (ServerPlayer)(collidingEntities.get(i));
                // the server only knows how fast a player falls from the last movement packet
                double fallSpeed = Math.min(player.getDeltaMovement().y, player.getKnownMovement().y);
                // player must be falling at a certain speed onto the worm to mount
                if(owner != null && owner.mountableTimer > 0 && fallSpeed < -1.0) {
                    owner.mountPlayer(player);
                    continue;
                }
            }
            if (collidingEntities.get(i) instanceof LivingEntity) {
                LivingEntity target = (LivingEntity) (collidingEntities.get(i));
                // a rider is never hurt by the worm it rides
                if (target.getVehicle() instanceof WormSegment) continue;
                if (owner != null && owner.turnedAway) continue;
                if (target.hurtTime == 0) {
                    Vec3 vec3 = (target.position().subtract(this.position())).normalize();
                    // No push without a wound: hurtTime stays at 0 for a target that cannot be hurt (creative, just respawned,
                    // hit stopped by a shield), so each segment would push it again every tick until its speed hangs the server.
                    if (!target.hurt(dmgSource, (float) getDamage())) continue;
                    Vec3 knockback = getKB();
                    target.addDeltaMovement(new Vec3(vec3.x * knockback.x, vec3.y * knockback.y, vec3.z * knockback.z));
                }
            }
        }
    }

    /** Size compared with an adult. The segment length says it on both sides. */
    public float getSizeFactor() {
        return getLength() / WormChainEntity.ADULT_SEGMENT_LENGTH;
    }

    @Override
    public EntityDimensions getDimensions(Pose pose) {
        return super.getDimensions(pose).scale(getSizeFactor());
    }

    @Override
    public void onSyncedDataUpdated(EntityDataAccessor<?> key) {
        super.onSyncedDataUpdated(key);
        if (LENGTH.equals(key)) refreshDimensions();
    }

    protected double getDamage() {
        return 10.0f * ServerConfigs.DAMAGE_SCALE.get() * (owner == null ? 1 : owner.getWormSize().damage);
    }
    protected Vec3 getKB() { return new Vec3(3,2,3).scale(Math.sqrt(getSizeFactor())); }

    @Override
    public void registerControllers(AnimatableManager.ControllerRegistrar controllerRegistrar) {
        controllerRegistrar.add(new AnimationController<>(this, "controller", 0, this::predicate));
    }
    private <T extends GeoAnimatable> PlayState predicate(AnimationState<T> tAnimationState) {
        return PlayState.CONTINUE;
    }

    @Override
    public AnimatableInstanceCache getAnimatableInstanceCache() {
        return cache;
    }

    @Override
    protected void readAdditionalSaveData(CompoundTag pCompound) {
        super.readAdditionalSaveData(pCompound);
        if (pCompound.hasUUID("chain_entity_UUID")) ownerEntityUUID = pCompound.getUUID("chain_entity_UUID");
    }

    @Override
    protected void addAdditionalSaveData(CompoundTag pCompound) {
        super.addAdditionalSaveData(pCompound);
        if (ownerEntityUUID != null) pCompound.putUUID("chain_entity_UUID", ownerEntityUUID);
    }

    public void setOwnerEntityUUID(UUID uuid) {
        this.ownerEntityUUID = uuid;
    }
    public WormChainEntity getOwner() {
        if(this.ownerEntityUUID == null) return null;
        List<WormChainEntity> nearbyChainEntities = this.level().getEntitiesOfClass(
                WormChainEntity.class,
                new AABB(this.position().add(200, 200, 200), this.position().add(-200, -200, -200))
        );
        return
                nearbyChainEntities.stream()
                        .filter(obj -> obj.getStringUUID().equals(ownerEntityUUID.toString()))
                        .findFirst()
                        .orElse(null);
    }

    @Override
    public boolean canBeHitByProjectile() {
        return true;
    }

    @Override
    protected void positionRider(Entity pPassenger, Entity.MoveFunction pCallback) {
        if (this.hasPassenger(pPassenger)) {
            // standing on the scales, on the side of the body that faces the sky
            Vec3 scale = getVisualScale(), front = getDirectionVector();
            Vec3 up = new Vec3(0, 1, 0).subtract(front.scale(front.y));
            up = up.lengthSqr() < 0.05 ? new Vec3(0, 1, 0) : up.normalize();
            Vec3 feet = position().add(0, scale.y / 2, 0).add(up.scale(scale.x / 2 * STAND));
            pCallback.accept(pPassenger, feet.x, feet.y, feet.z);
        }
    }

    /** Riders stand, a hook in each hand. */
    @Override
    public boolean shouldRiderSit() {
        return false;
    }

    /** Top of the scales, in radii of the body. */
    private static final double STAND = 1.1;
}
