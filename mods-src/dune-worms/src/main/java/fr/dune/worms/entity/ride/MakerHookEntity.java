package fr.dune.worms.entity.ride;

import fr.dune.worms.entity.IK.worm.WormChainEntity;
import fr.dune.worms.entity.IK.worm.WormSegment;
import fr.dune.worms.entity.ModEntities;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.syncher.EntityDataAccessor;
import net.minecraft.network.syncher.EntityDataSerializers;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

/**
 * The head of a maker hook at the end of its cable. Thrown, it flies straight until it bites a worm;
 * if it bites nothing it comes back to the hand. Planted, it stays on its segment: both sides compute
 * its place from the segment, so that it never lags behind the worm.
 */
public class MakerHookEntity extends Entity {
    public static final double RANGE = 26;
    private static final double SPEED = 1.8, BACK = 2.4, REACH = 0.8;

    private static final EntityDataAccessor<Integer> OWNER = SynchedEntityData.defineId(MakerHookEntity.class, EntityDataSerializers.INT);
    private static final EntityDataAccessor<Integer> TARGET = SynchedEntityData.defineId(MakerHookEntity.class, EntityDataSerializers.INT);
    /** Which hand holds the cable: 1 right, -1 left. */
    private static final EntityDataAccessor<Integer> SIDE = SynchedEntityData.defineId(MakerHookEntity.class, EntityDataSerializers.INT);
    /** Where it bites, in worm radii: towards the right of the segment, its top and its front. */
    private static final EntityDataAccessor<org.joml.Vector3f> BITE = SynchedEntityData.defineId(MakerHookEntity.class, EntityDataSerializers.VECTOR3);

    private Vec3 heading = Vec3.ZERO;
    private boolean returning, rein;
    private int loose;

    public MakerHookEntity(EntityType<? extends MakerHookEntity> type, Level level) {
        super(type, level);
        noPhysics = true;
        setNoGravity(true);
    }

    /** Throws the hook where the player looks. */
    public static MakerHookEntity launch(ServerPlayer player) {
        MakerHookEntity hook = new MakerHookEntity(ModEntities.MAKER_HOOK.get(), player.level());
        hook.heading = player.getLookAngle();
        hook.entityData.set(OWNER, player.getId());
        hook.setPos(player.getEyePosition().add(hook.heading.scale(0.6)));
        player.level().addFreshEntity(hook);
        player.level().playSound(null, player.blockPosition(), SoundEvents.TRIDENT_THROW.value(), SoundSource.PLAYERS, 0.7f, 1.3f);
        return hook;
    }

    /** Plants a hook in front of a rider, on the right (1) or on the left (-1) of the segment they stand on. */
    public static MakerHookEntity rein(ServerPlayer player, WormSegment segment, int side) {
        MakerHookEntity hook = new MakerHookEntity(ModEntities.MAKER_HOOK.get(), player.level());
        hook.rein = true;
        hook.entityData.set(OWNER, player.getId());
        hook.entityData.set(SIDE, side);
        hook.entityData.set(BITE, new org.joml.Vector3f(side * 0.5f, 0.85f, 0.9f));
        hook.entityData.set(TARGET, segment.getId());
        hook.setPos(hook.anchor(segment, 1));
        player.level().addFreshEntity(hook);
        return hook;
    }

    public Player owner() {
        return level().getEntity(entityData.get(OWNER)) instanceof Player player ? player : null;
    }

    public WormSegment segment() {
        int id = entityData.get(TARGET);
        return id >= 0 && level().getEntity(id) instanceof WormSegment segment ? segment : null;
    }

    public int side() { return entityData.get(SIDE); }
    public boolean isPlanted() { return entityData.get(TARGET) >= 0; }
    /** The worm it bites, or null. */
    public WormChainEntity worm() {
        WormSegment segment = segment();
        return segment == null ? null : segment.getOwner();
    }

    /** Lets go: the hook comes back to the hand. */
    public void release() {
        entityData.set(TARGET, -1);
        returning = true;
        rein = false;
    }

    /** Where the hook sits on its segment. */
    public Vec3 anchor(WormSegment segment, float partialTick) {
        boolean client = level().isClientSide();
        Vec3 front = client ? segment.getRenderDirectionVector(partialTick) : segment.getDirectionVector();
        Vec3 up = client ? segment.getRenderUpVector(partialTick) : segment.getUpVector();
        Vec3 right = front.cross(up).normalize();
        up = right.cross(front);
        Vec3 scale = segment.getVisualScale();
        double radius = scale.x / 2;
        org.joml.Vector3f bite = entityData.get(BITE);
        return segment.getPosition(partialTick).add(0, scale.y / 2, 0)
                .add(right.scale(bite.x * radius)).add(up.scale(bite.y * radius)).add(front.scale(bite.z * radius));
    }

    @Override
    public void tick() {
        super.tick();
        WormSegment segment = segment();
        if (segment != null) {
            setPos(anchor(segment, 1));
            setDeltaMovement(Vec3.ZERO);
        }
        if (level().isClientSide()) {
            if (segment == null) setPos(position().add(getDeltaMovement()));
            return;
        }
        Player owner = owner();
        if (owner == null || !owner.isAlive() || tickCount > 20 * 3600) { discard(); return; }
        if (isPlanted()) {
            // a rein lasts as long as the ride; a hook in a worm that is gone has nothing to hold
            loose = segment == null || rein && !(owner.getVehicle() instanceof WormSegment) ? loose + 1 : 0;
            if (loose > 3) release();
        } else if (returning) {
            Vec3 way = owner.position().add(0, 1, 0).subtract(position());
            if (way.length() < BACK || way.length() > 80) { discard(); return; }
            move(way.normalize().scale(BACK));
        } else {
            fly(owner);
        }
    }

    private void move(Vec3 step) {
        setDeltaMovement(step);
        setPos(position().add(step));
        hasImpulse = true;
    }

    private void fly(Player owner) {
        Vec3 from = position(), to = from.add(heading.scale(SPEED));
        HitResult wall = level().clip(new ClipContext(from, to, ClipContext.Block.COLLIDER, ClipContext.Fluid.NONE, this));
        if (wall.getType() != HitResult.Type.MISS) to = wall.getLocation();
        WormSegment bitten = null;
        double nearest = Double.MAX_VALUE;
        for (WormSegment segment : level().getEntitiesOfClass(WormSegment.class, new AABB(from, to).inflate(REACH))) {
            AABB box = segment.getBoundingBox().inflate(REACH);
            double d = box.contains(from) ? 0 : box.clip(from, to).map(from::distanceToSqr).orElse(Double.MAX_VALUE);
            if (d < nearest) { nearest = d; bitten = segment; }
        }
        if (bitten != null) {
            bite(bitten, nearest == 0 ? from : from.add(heading.scale(Math.sqrt(nearest))));
        } else if (wall.getType() != HitResult.Type.MISS || to.distanceTo(owner.getEyePosition()) > RANGE) {
            setPos(to);
            returning = true;
        } else {
            move(to.subtract(from));
        }
    }

    private void bite(WormSegment segment, Vec3 at) {
        Vec3 scale = segment.getVisualScale();
        double radius = scale.x / 2;
        Vec3 front = segment.getDirectionVector(), right = front.cross(segment.getUpVector()).normalize(), up = right.cross(front);
        Vec3 out = at.subtract(segment.position().add(0, scale.y / 2, 0));
        double x = out.dot(right), y = out.dot(up), z = out.dot(front);
        // the hitbox is a cube, the body is round: bring the hook to the hide
        double off = Math.max(0.01, Math.sqrt(x * x + y * y));
        entityData.set(BITE, new org.joml.Vector3f((float) (x / off * 0.98), (float) (y / off * 0.98),
                (float) Math.clamp(z / radius, -0.7, 0.7)));
        entityData.set(TARGET, segment.getId());
        setPos(anchor(segment, 1));
        level().playSound(null, blockPosition(), SoundEvents.TRIDENT_HIT, SoundSource.PLAYERS, 1f, 0.8f);
    }

    @Override
    protected void defineSynchedData(SynchedEntityData.Builder builder) {
        builder.define(OWNER, -1);
        builder.define(TARGET, -1);
        builder.define(SIDE, 1);
        builder.define(BITE, new org.joml.Vector3f(0, 1, 0));
    }

    @Override
    protected void readAdditionalSaveData(CompoundTag tag) {}
    @Override
    protected void addAdditionalSaveData(CompoundTag tag) {}
    @Override
    public boolean shouldRenderAtSqrDistance(double distance) { return distance < 160 * 160; }
}
