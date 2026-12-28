package fr.dune.worms.entity.IK.worm;

import fr.dune.worms.DuneWorms;
import fr.dune.worms.block.ModBlockEntities;
import fr.dune.worms.config.ServerConfigs;
import fr.dune.worms.entity.IK.AbstractWormController;
import fr.dune.worms.entity.IK.physics.SurfaceNormalSampler;
import fr.dune.worms.entity.IK.physics.WormControlPoint;
import fr.dune.worms.entity.IK.physics.WormPhysics;
import fr.dune.worms.entity.ModEntities;
import fr.dune.worms.helper.SandEffects;
import fr.dune.worms.helper.SandSink;
import fr.dune.worms.item.ModItems;
import fr.dune.worms.network.ShakePayload;
import fr.dune.worms.network.WakePayload;
import fr.dune.worms.wake.WormWakes;
import fr.dune.worms.decoy.ShieldDecoy;
import fr.dune.worms.water.WaterGrid;
import fr.dune.worms.sound.ModSounds;
import net.minecraft.ChatFormatting;
import net.minecraft.core.BlockPos;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.chat.Component;
import net.minecraft.network.syncher.EntityDataAccessor;
import net.minecraft.network.syncher.EntityDataSerializers;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.ai.targeting.TargetingConditions;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;
import org.joml.Vector3d;
import org.joml.Vector3f;

import java.util.ArrayList;
import java.util.List;

import static fr.dune.worms.helper.BiomeHelper.isDesertBiome;

public class WormChainEntity extends AbstractWormController {
    public static final float ADULT_SEGMENT_LENGTH = 1.75f;
    /** Tag the pack puts on a player whose shield hums on the sand (dune_survival.js). */
    private static final String SHIELD_TAG = "dune_humming";
    private static final double SHIELD_RANGE = 150;
    /** How long the rage lasts once the hum stops. */
    private static final int CALM_TICKS = 300;
    private static final double RAGE_SPEED = 1.3;
    private int rageTicks = 0;
    private static final double GAPE = 2;
    private static final int PATIENCE = 1200;
    private Vec3 circled;
    private int circling;
    /** Ordinal of the {@link WormSize}, or -1 until it is chosen. */
    private static final EntityDataAccessor<Integer> SIZE = SynchedEntityData.defineId(WormChainEntity.class, EntityDataSerializers.INT);
    // speed the distances of the hunt were tuned for
    private static final float HUNT_SCALE = 1.3f;
    // every non-head segment gets its own gravity/ground-conforming physics point, so the body
    // can sag/conform to terrain between the head and the tail instead of just draping in a
    // straight geometric line behind wherever the head has been. Tuned per-bond (~1.75 blocks),
    // not per-arc, since corrections compound down the chain within a single fabrikForward pass.
    private static final Vec3 SEGMENT_GRAVITY = new Vec3(0, -0.006, 0);
    private static final double SEGMENT_MAX_FALL_SPEED = 0.25;
    private WormControlPoint[] controlPoints;
    private static final int BURST_TICKS = 5;
    private final List<Ripple> ripples = new ArrayList<>();
    private int rippleCooldown = 0;
    private Vec3 burstPos = Vec3.ZERO;
    private int burstTicks = 0;
    private boolean breaching = false;
    private int soundFrequencyCount = 0;
    public LivingEntity aggroTargetEntity;
    public boolean removed = false;
    private int discardTimer = 0;
    private int noTargetEscapeTimer = 0;
    private boolean escaping = false;
    /** Sent away by turnAway: it dives, and wounds nobody on its way down. */
    boolean turnedAway = false;
    /** Coming from afar, half out of the sand. */
    private boolean surfacing = false;
    private int noPlayerDiscardTimer = 0;
    private boolean isChasing = false;
    public int dmgTaken = 0;
    private WormHeadSegment head;
    public Vec3 thumperTarget = null;
    private int despawnTimer = 0;
    Vec3 goal;
    public int stage;
    public boolean vulnerable = true;
    public int mountableTimer = 0;
    public boolean mounted = false;
    private int dismountTimer = 0;
    Player rider;

    public WormChainEntity(EntityType<?> pEntityType, Level pLevel) {
        super(pEntityType, pLevel);
    }

    public void initWorm() {
        if(segmentCount == 0) {
            WormSize size = pickWormSize();
            float length = ADULT_SEGMENT_LENGTH * size.scale;
            Vec3 full = new Vec3(7.5, 7.5, 5).scale(size.scale);
            int tail = size.segments / 9;
            for(int i=0; i<size.segments; i++) {
                double taper = Math.min(1, (i + 2) / (tail + 1.0));
                addWormSegment(length, new Vec3(1,0,0), new Vec3(full.x * taper, full.y * taper, full.z));
            }
            addHeadSegment(length, new Vec3(1,0,0), full);
            if(aggroTargetEntity == null && thumperTarget == null) {
                retarget(50);
            }
            Vec3 targetedObjectPos = getTargetedObjectPos();
            if(targetedObjectPos != null) {
//                System.out.println("initial head direction vector:" + aggroTargetEntity.position().subtract(this.position()).normalize());
                Vec3 lookAtAggroEntity = targetedObjectPos.subtract(this.position()).normalize();
                for(int i=0; i<this.segmentCount; i++) {
                    segments.get(i).setDirectionVector(lookAtAggroEntity);
                }
            }
            initControlPoints();
        }
    }

    @Override
    protected void defineSynchedData(SynchedEntityData.Builder builder) {
        super.defineSynchedData(builder);
        builder.define(SIZE, -1);
    }

    /** Adult until the size is chosen. */
    public WormSize getWormSize() {
        int size = this.entityData.get(SIZE);
        return size < 0 || size >= WormSize.values().length ? WormSize.ADULT : WormSize.values()[size];
    }

    /** Only before the first tick: the segments are built once. */
    public void setWormSize(WormSize size) {
        if (segmentCount == 0) this.entityData.set(SIZE, size.ordinal());
    }

    private WormSize pickWormSize() {
        if (this.entityData.get(SIZE) < 0) setWormSize(WormSize.random(this.random));
        return getWormSize();
    }

    public int totalHealth() {
        return Math.max(3, Math.round(ServerConfigs.HEALTH.get() * getWormSize().health));
    }

    /** Chooses the size if nobody did, so that the call fits the animal. */
    public void playSpawnSound() {
        this.playSound(ModSounds.WORM_SPAWN.get(), 100, pickWormSize().pitch);
    }

    private void initControlPoints() {
        controlPoints = new WormControlPoint[segmentCount];
        for (int i = 0; i < segmentCount - 1; i++) {
            controlPoints[i] = new WormControlPoint(segments.get(i).position());
        }
    }

    // gravity/ground-conforming physics for a single non-head segment, called inline from
    // fabrikForward() with the live, this-tick natural position for that spot in the chain. Lazily
    // (re)builds controlPoints if it's missing or stale - segmentCount is restored from NBT before
    // initWorm() (and thus initControlPoints()) ever gets a chance to run again after a save/
    // reload, so without this guard controlPoints would still be null the first tick after reload.
    @Override
    protected Vec3 adjustSegmentPosition(int i, Vec3 naturalPosition) {
        if (controlPoints == null || controlPoints.length != segmentCount) initControlPoints();
        WormControlPoint controlPoint = controlPoints[i];
        double probeHalfWidth = Math.max(1.0, segments.get(i).getVisualScale().x / 2.0);
        controlPoint.tick(this.level(), naturalPosition, SEGMENT_GRAVITY, SEGMENT_MAX_FALL_SPEED, probeHalfWidth);
        return controlPoint.getPosition();
    }

    // returns 0 if normal, 1 if freeze ticking
    private int despawnBehavior() {
        for (int j = 0; j < this.segments.size(); j++) {
            if (segments.get(j) == null) {
                if(discardTimer < 100) discardTimer++;
                else this.discard();
                return 1;
            }
        }
        discardTimer = 0;
        // despawn if no players within 400 blocks for 3 seconds
        if(this.level().getNearestPlayer(this, 400) == null) {
            if(this.noPlayerDiscardTimer < 60) noPlayerDiscardTimer++;
            else this.discard();
            return 1;
        }
        else noPlayerDiscardTimer = 0;
        return 0;
    }

    /**
     * Where the chain itself stands: at the tail, or under the rider when there is one. The tail trails up to
     * 150 blocks behind, out of the simulated area on many servers: the chain stopped there and threw its rider.
     */
    private net.minecraft.world.entity.Entity anchor() {
        for (int i = segmentCount - 1; i > 0; i--) {
            if (segments.get(i) != null && !segments.get(i).getPassengers().isEmpty()) return segments.get(i);
        }
        return segments.get(0);
    }

    private void fikBehavior() {
        // keep position on root
        // update upVector for every tick
        if (!segments.isEmpty()) {
            setPos(anchor().position());
            Vec3 rootToEnd = (segments.get(segmentCount-1).position().subtract(segments.get(0).position())).cross(new Vec3(0,0,1));
            for(int i=0; i<this.segmentCount; i++) {
                if(segments.get(i) != null) {
                    segments.get(i).setUpVector(rootToEnd);
                }
            }
        }
    }

    /** Seen coming from afar (WormWakes): it swims at once, even nearer than where a hunt would start that way. */
    public void arriveSwimming() {
        surfacing = ServerConfigs.SURFACE_APPROACH.get();
    }

    /** Its plume, drawn by the clients like that of a worm still too far to be an entity. */
    private void sendWake(double y, int state) {
        Vec3 at = head.position();
        WormWakes.send((ServerLevel) level(), at.x, at.z, 700, new WakePayload(-1 - getId(), (float) at.x, (float) y, (float) at.z,
                (float) targetV.x, (float) targetV.z, getWormSize().scale, state));
    }

    /** Length of a leap while the worm closes in from afar. */
    private double stride() {
        return 20 * Math.max(1, getWormSize().scale);
    }

    /** How far from its target the worm dives. */
    private double diveDistance() {
        return 60 * Math.max(1, Math.sqrt(getWormSize().scale));
    }

    /**
     * From afar the worm swims half out of the sand, straight at its target, then dives to strike from below.
     * Returns false when it is close enough for the usual hunt.
     */
    private boolean surfaceApproach(Vec3 targetPos) {
        Vec3 way = targetPos.subtract(head.position()).multiply(1, 0, 1);
        double dist = way.length();
        if (!surfacing) {
            if (dist < 1.5 * diveDistance() || !ServerConfigs.SURFACE_APPROACH.get() || head.getY() > groundY(head.position()) + 2) return false;
            surfacing = true;
        }
        if (dist < diveDistance()) {
            surfacing = false;
            isChasing = false;
            sendWake(targetPos.y, WakePayload.GONE);
            goal = targetPos;
            // no control until it is deep enough, exactly as after a strike
            stage = 1;
            targetV = new Vec3(targetV.x, Math.min(targetV.y, -0.15), targetV.z);
            Vec3 plume = head.position();
            startBurst(new Vec3(plume.x, groundY(plume), plume.z));
            playSound(ModSounds.WORM_LAND.get(), 10f * getWormSize().shakeRange / 100f, getWormSize().pitch);
            target = head.position().add(targetV);
            return true;
        }
        WormSize size = getWormSize();
        way = way.scale(1 / dist);
        Vec3 front = head.position().add(way.scale(14 * size.scale));
        boolean open = openSand(head.position()) && openSand(front) && openSand(head.position().add(way.scale(28 * size.scale)));
        double ground = Math.max(groundY(head.position()), groundY(front) - 2 * size.scale);
        // under a village or a rock it goes deep, elsewhere half of its body shows, with a slow swell
        double height = open ? ground + (0.4 + 0.9 * Math.sin(tickCount * 0.09)) * size.scale : ground - 12 * size.scale;
        double climb = Mth.clamp((height - head.getY()) * 0.12, -0.45, 0.4);
        double speed = 0.65 * size.speed * rage();
        targetV = new Vec3(Mth.lerp(0.12, targetV.x, way.x * speed), Mth.lerp(0.25, targetV.y, climb), Mth.lerp(0.12, targetV.z, way.z * speed));
        target = head.position().add(targetV);
        vulnerable = true;
        if (open && tickCount % 10 == 0) sendWake(ground, WakePayload.RUNNING);
        if (open && Math.abs(height - head.getY()) < 4 * size.scale) {
            SandEffects.wake((ServerLevel) level(), head.position(), way, size.scale);
            if (tickCount % 30 == 0) head.playSound(ModSounds.WORM_BURROW.get(), 6f * size.shakeRange / 100f, 0.8f * size.pitch);
        }
        return true;
    }

    /** Height of the ground there, or of the head where nothing is loaded. */
    private double groundY(Vec3 pos) {
        BlockPos at = BlockPos.containing(pos);
        if (!SandSink.loaded((ServerLevel) level(), at.getX() >> 4, at.getZ() >> 4)) return head.getY();
        return level().getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, at.getX(), at.getZ());
    }

    private boolean openSand(Vec3 pos) {
        BlockPos at = BlockPos.containing(pos);
        if (!SandSink.loaded((ServerLevel) level(), at.getX() >> 4, at.getZ() >> 4)) return false;
        int reach = Math.max(3, Math.round(4 * getWormSize().scale));
        for (int dx = -reach; dx <= reach; dx += reach) {
            for (int dz = -reach; dz <= reach; dz += reach) {
                int x = at.getX() + dx, z = at.getZ() + dz;
                if (!SandSink.loaded((ServerLevel) level(), x >> 4, z >> 4)) return false;
                BlockPos top = new BlockPos(x, level().getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, x, z) - 1, z);
                if (!SandSink.isSand(level().getBlockState(top))) return false;
            }
        }
        return true;
    }

    private void dolphinBehavior() {
        Vec3 targetedObjectPos = getTargetedObjectPos();
        if(!isChasing) {
            Vec3 towardTarget = (targetedObjectPos.subtract(head.position())).normalize().multiply(stride(),0,stride());
            goal = head.position().add(towardTarget.x, 0, towardTarget.z);
            goal = new Vec3(goal.x, targetedObjectPos.y, goal.z);
//            System.out.println("chasing:" + goal);
            isChasing = true;
        }
        else if(head.position().subtract(goal).horizontalDistance() <= stride() / 2) {
            Vec3 towardTarget = (targetedObjectPos.subtract(head.position())).normalize().multiply(stride(),0,stride());
            goal = head.position().add(towardTarget.x, 0, towardTarget.z);
            goal = new Vec3(goal.x, targetedObjectPos.y, goal.z);
//            System.out.println("re chasing:" + goal);
        }
    }

    /** How strongly the worm is felt at this distance, from 1.2 next to it down to 0.2. */
    private static float rumble(double dist) {
        return (float) (1 / (1 + Math.pow(1.1, dist - 17.5))) + 0.2f;
    }

    private void startBurst(Vec3 pos) {
        burstPos = pos;
        burstTicks = BURST_TICKS;
    }

    private void tickParticles() {
        ServerLevel level = (ServerLevel) this.level();
        if (burstTicks > 0) {
            burstTicks--;
            SandEffects.burst(level, burstPos, 1.25f * getWormSize().scale, ServerConfigs.ENABLE_BREACH_SMOKE_PARTICLES.get());
        }
        ripples.removeIf(ripple -> ripple.ticksLeft <= 0);
        for (Ripple ripple : ripples) SandEffects.sinkHole(level, ripple.pos, ripple.ticksLeft--, getWormSize().scale);
        if (rippleCooldown > 0) rippleCooldown--;
    }

    private void VFXSFXBehavior() {
        WormSize size = getWormSize();
        float loudness = size.shakeRange / 100f;
        // if burrowing
        if (this.level().collidesWithSuffocatingBlock(null, head.getBoundingBox())) {
            // tremor: a short shake renewed every few ticks while the worm is under the sand
            if (this.tickCount % 4 == 0) {
                for (ServerPlayer player : ((ServerLevel) this.level()).players()) {
                    float dist = player.distanceTo(head);
                    if (dist <= size.shakeRange) {
                        ShakePayload.send(player, 20, 0.65f * size.shake * rumble(dist * 100 / size.shakeRange), false);
                    }
                }
            }
            // burrowing sounds (serverside)
            Vec3 targetedObjectPos = getTargetedObjectPos();
            if(targetedObjectPos != null) {
                double dist = targetedObjectPos.distanceTo(head.position());
                float intensity = rumble(dist);
                if (soundFrequencyCount >= 10 - (intensity * 10)) {
                    head.playSound(SoundEvents.SAND_BREAK, 80f * intensity * loudness, intensity * size.pitch);
                    head.playSound(ModSounds.WORM_BURROW.get(), 80f * intensity * loudness, intensity * size.pitch);
                    soundFrequencyCount = 0;
                } else soundFrequencyCount++;
            }
        }
        // swimming half out of the sand is neither a breach nor a landing
        if(surfacing) {
            breaching = false;
            return;
        }
        // breaching vfx
        if(!breaching && predictBreach(this.level(), head)) {
            breaching = true;
            Vec3 particlePos = head.position().add(head.getDirectionVector().scale(8 * size.scale));
            startBurst(particlePos);
            if (!escaping) this.playSound(ModSounds.WORM_BREACH.get(), 10f * loudness, size.pitch);
        }
        else if(breaching && !predictBreach(this.level(), head)) {
            breaching = false;
            Vec3 particlePos = head.position().add(head.getDirectionVector().scale(8 * size.scale));
            startBurst(particlePos);
            if (!escaping) this.playSound(ModSounds.WORM_LAND.get(), 10f * loudness, size.pitch);
        }
    }

    // returns
    private void wormAIBehavior() {
        WormSize size = getWormSize();
        double huntScale = HUNT_SCALE * size.depth;
        // retarget if target entity is gone
        if(thumperTarget == null && (aggroTargetEntity == null || aggroTargetEntity.isRemoved() || aggroTargetEntity.isDeadOrDying() || !isDesertBiome(aggroTargetEntity))) {
            retarget(50);
            if(noTargetEscapeTimer >= 60) escaping = true;
        }
        else if (!escaping) {
            // if too far, chase by dolphining
            Vec3 targetedObjectPos = getTargetedObjectPos();
            if(targetedObjectPos == null) {
                target = head.position().add(targetV);
                return;
            }
            if (stage == 0 && surfaceApproach(targetedObjectPos)) return;
            if (head.position().subtract(targetedObjectPos).horizontalDistance() > 2.5 * stride()) {
                dolphinBehavior();
            }
            else isChasing = false;

            // if not chasing, assign goal accordingly
            if(!isChasing) {
                // assign goal to aggro entity until close enough
                if (!(stage == 0 && targetedObjectPos.distanceTo(head.position()) < 22 * huntScale))
                    goal = targetedObjectPos;
                else if (goal == null) goal = targetedObjectPos;
                else if (stage == 0) sinkHole(goal);
            }

            // apply target velocity to target
            target = head.position().add(targetV);
            Vec3 moveTowardVec = (goal.subtract(head.position())).normalize();

            // stage 0: controlled movement
            if (stage == 0) {
                applyAcceleration(moveTowardVec.scale(0.1 * size.speed));

                // make vulnerable to attacks again
                vulnerable = true;

                // if worm is close enough & not "looking" at target, it has charged past it
                if (moveTowardVec.dot(head.getDirectionVector()) < 0.25 || !(this.level().collidesWithSuffocatingBlock(null, head.getBoundingBox())))
                    stage = 1;
            }
            // stage 1: no control, charging, post-breach and briefly after post-entry
            if (stage == 1) {
                // if in the air
                if (!(this.level().collidesWithSuffocatingBlock(null, head.getBoundingBox()))) {
                    if(targetedObjectPos.y - head.position().y > 30) retarget(50);
                    // gravity
                    applyAcceleration(new Vec3(0, -size.gravity, 0));
                    // small
                    // targeting acceleration
                    if (moveTowardVec.y < 0) moveTowardVec = new Vec3(moveTowardVec.x, 0, moveTowardVec.z);
                    if (goal.y - head.position().y < 20) applyAcceleration(moveTowardVec.scale(0.01));
                }
                // otherwise, must be 16 blocks away & at least 10 blocks deeper than target to lock back onto target entity
                else if (head.position().distanceTo(goal) > 4 * huntScale && (goal.y - head.position().y >= 20 * huntScale))
                    stage = 0;
                else applyAcceleration(new Vec3(0, -0.02 * size.speed, 0));
            }
        }

        // escape behavior
        if(escaping) {
            applyAcceleration(new Vec3(0, -size.gravity, 0));
            target = head.position().add(targetV);
        }

    }


    private void mountedWormAIBehavior() {
        // if dismount
        if(rider == null || segments.get(segmentCount - 3).getPassengers().isEmpty()) {
            this.mounted = false;
            this.escaping = true;
            return;
        }

        SurfaceNormalSampler.Sample ground = SurfaceNormalSampler.sampleAABB(this.level(), head.getBoundingBox());

        // gravity
        Vec3 gForce = new Vec3(0,-0.016,0);
        // steering
        Vec3 riderForce = new Vec3(0,0,0);
        if(ground.grounded()) {
            riderForce = rider.getLookAngle().normalize().scale(0.04);
            if(rider.zza > 0) riderForce = riderForce.add(rider.getLookAngle().normalize().scale(0.04));
        }
        double frictionCoefficient = 0.8;
        targetV = WormPhysics.resolveGroundVelocity(targetV, riderForce, gForce, ground, frictionCoefficient);
        target = head.position().add(targetV);

        // dismount if leave biome for 10+ seconds
        if(this.dismountTimer > 200 || this.escaping) this.segments.get(segmentCount - 3).getPassengers().get(0).dismountTo(head.position().x, head.position().y+5, head.position().z);
        if(!isDesertBiome(head)) this.dismountTimer++;
        else this.dismountTimer = 0;
    }

    @Override
    public void tick() {
        super.tick();
        if(!this.level().isClientSide()) {
            if(mountableTimer > 0) mountableTimer--;
            // check if despawn is necessary every tick
            if (despawnBehavior() == 1) return;

            // forward inverse kinematics for worm
            fikBehavior();

            shieldRage();

            // flee if targeting on non survival player for more than x minutes
            if(aggroTargetEntity != null) {
                if(!(aggroTargetEntity instanceof Player)) despawnTimer++;
                else if (((Player) aggroTargetEntity).isCreative()) despawnTimer++;
                else despawnTimer = 0;
                if(despawnTimer >= ServerConfigs.DESPAWN_TIMER.get()*20) escaping = true;
            }

            if(!segments.isEmpty()) {
                // update/assign head if necessary
                if(head == null) {
                    if(segments.get(segmentCount - 1).getClass() == WormHeadSegment.class) head = (WormHeadSegment)segments.get(segmentCount - 1);
                }
                if(head == null) return;
                if(thumperTarget != null) {
                    BlockPos thumperBPos = BlockPos.containing(thumperTarget.x, thumperTarget.y, thumperTarget.z);
                    if (ShieldDecoy.humming(this.level(), thumperTarget)) swallowDecoy(thumperBPos);
                    else if (this.head.isColliding(thumperBPos, this.level().getBlockState(thumperBPos))) {
                        this.level().destroyBlock(thumperBPos, false);
                    }
                }
                if(!mounted) wormAIBehavior();
                else mountedWormAIBehavior();
                waterBarrier();
                VFXSFXBehavior();
                tickParticles();
                fabrik();
            }
        }
    }

    /** Ticks held off a worksite by its water before the worm gives the hunt up. */
    private static final int WATER_PATIENCE = 400;
    private int waterHeld = 0;
    private final int[] waterSide = {1};

    /** A fed canal turns the worm at its edge (fr.dune.worms.water); a ridden one is only turned aside. */
    private void waterBarrier() {
        if (head == null || escaping) return;
        String dimension = level().dimension().location().toString();
        Vec3 at = head.position();
        double[] way = WaterGrid.steer(dimension, at.x, at.z, targetV.x, targetV.z, 3.75 * getWormSize().scale, waterSide);
        if (way != null) {
            targetV = new Vec3(way[0], targetV.y, way[1]);
            target = at.add(targetV);
        }
        if (mounted) return;
        Vec3 prey = getTargetedObjectPos();
        boolean sheltered = prey != null && WaterGrid.closed(dimension, prey.x, prey.z)
                && !WaterGrid.closed(dimension, at.x, at.z) && at.subtract(prey).horizontalDistance() < 100;
        if (way == null && !sheltered) {
            if (waterHeld > 0) waterHeld--;
            return;
        }
        if (++waterHeld < WATER_PATIENCE) return;
        // it cannot pass: it gives the hunt up and dives, enraged or not
        turnedAway = true;
        escaping = true;
        for (Player p : level().players()) {
            if (p.distanceTo(head) <= 150) p.displayClientMessage(Component.translatable("dune.wtl.worm_turns").withStyle(ChatFormatting.AQUA), false);
        }
    }

    /** A shield drives the worm mad: it leaves whatever it hunted, thumper included, for the bearer. */
    private void shieldRage() {
        if (rageTicks > 0) rageTicks--;
        if (tickCount % 20 != 1 || mounted || escaping) return;
        // a buried lure hums louder than any bearer
        if (thumperTarget != null && ShieldDecoy.humming(level(), thumperTarget)) return;
        Player bearer = null;
        double closest = SHIELD_RANGE * SHIELD_RANGE;
        for (Player p : level().players()) {
            if (!p.getTags().contains(SHIELD_TAG) || p.isCreative() || p.isSpectator() || !p.isAlive() || !isDesertBiome(p)) continue;
            double dx = p.getX() - getX(), dz = p.getZ() - getZ();
            double distance = dx * dx + dz * dz;
            // the one it is already mad at keeps it
            if (p == aggroTargetEntity && rageTicks > 0) distance = 0;
            if (distance <= closest) {
                closest = distance;
                bearer = p;
            }
        }
        if (bearer == null) return;
        if (rageTicks == 0 || bearer != aggroTargetEntity) {
            playSound(ModSounds.WORM_SPAWN.get(), 100, 0.7f * pickWormSize().pitch);
            bearer.displayClientMessage(Component.translatable("dune.surv.worm_enraged").withStyle(ChatFormatting.DARK_RED), false);
            isChasing = false;
        }
        rageTicks = CALM_TICKS;
        thumperTarget = null;
        aggroTargetEntity = bearer;
        noTargetEscapeTimer = 0;
    }

    /** A running thumper is a decoy: the worm leaves what it was hunting for the beat in the sand. */
    public void lure(Vec3 thumper) {
        if (mounted || escaping || rageTicks > 0 || thumperTarget != null) return;
        thumperTarget = thumper;
        aggroTargetEntity = null;
        noTargetEscapeTimer = 0;
        isChasing = false;
    }

    /** A shield humming under the sand (fr.dune.worms.decoy): the worm comes for it, enraged, whoever is there. */
    public boolean provoke(Vec3 spot) {
        if (mounted || escaping || scripted() || ridden()) return false;
        if (!isDrawnTo(spot)) {
            // already on another lure: that one keeps it
            if (thumperTarget != null && ShieldDecoy.humming(level(), thumperTarget)) return false;
            playSound(ModSounds.WORM_SPAWN.get(), 100, 0.7f * pickWormSize().pitch);
            thumperTarget = spot;
            isChasing = false;
        }
        aggroTargetEntity = null;
        rageTicks = CALM_TICKS;
        noTargetEscapeTimer = 0;
        return true;
    }

    /** Called up by the pack for a mission or a scene (tag dune_...): no lure takes it away. */
    /** Somebody stands on it: the hooks steer it, no lure takes it from them. */
    private boolean ridden() {
        return segments.stream().anyMatch(segment -> segment != null && !segment.getPassengers().isEmpty());
    }

    public boolean scripted() {
        for (String tag : getTags()) if (tag.startsWith("dune_")) return true;
        return false;
    }

    /**
     * The mouth takes a buried lure from a few blocks off: it is one block wide and the worm does not steer that finely.
     * A worm that circles it without ever touching takes it all the same after a minute, once close.
     */
    private void swallowDecoy(BlockPos decoy) {
        Vec3 spot = decoy.getCenter();
        if (!spot.equals(circled)) {
            circled = spot;
            circling = 0;
        }
        boolean near = head.position().subtract(spot).horizontalDistance() <= 2.5 * stride();
        if (head.getBoundingBox().inflate(GAPE).contains(spot) || ++circling > PATIENCE && near) {
            ShieldDecoy.swallow(level(), decoy);
        }
    }

    public boolean isDrawnTo(Vec3 spot) {
        return !mounted && !escaping && spot.equals(thumperTarget);
    }

    /** For the scripts: the worm gives up its hunt and dives for good. False if it is ridden or maddened by a shield. */
    public boolean turnAway() {
        if (mounted || rageTicks > 0) return false;
        turnedAway = true;
        escaping = true;
        return true;
    }

    private double rage() {
        return rageTicks > 0 ? RAGE_SPEED : 1;
    }

    // retarget to an entity in this priority:
    // 1. non-creative player at least 20 horizontal blocks away within 300 blocks
    // 2. farthest non-creative player within 20 horizontal block range
    // 3. mob (or creative player) at least 20 horizontal blocks away within 300 blocks
    // 4. farthest mob (or creative player) within a 20 block range
    private void retarget(float yRange) {
        Vec3 headPos = segments.get(segmentCount - 1).position();;
        List<LivingEntity> nearbyEntities = this.level().getEntitiesOfClass(LivingEntity.class,
                new AABB(headPos.x+150, headPos.y+150, headPos.z+150, headPos.x-150, headPos.y-150, headPos.z-150));
        List<Player> nearbyPlayers = this.level().getNearbyPlayers(TargetingConditions.forNonCombat(), null,
                new AABB(headPos.x+150, headPos.y+150, headPos.z+150, headPos.x-150, headPos.y-150, headPos.z-150));
        LivingEntity closestEntity = null;
        double closestDistanceSq = Double.MAX_VALUE;
        LivingEntity farthestTooCloseEntity = null;
        double fartestTooCloseDistanceSq = 0;

        for (Player entity : nearbyPlayers) {
            // do not retarget onto mobs outside the desert or underground
            if(!isDesertBiome(entity) || this.level().getBrightness(LightLayer.SKY, entity.blockPosition()) <= 0 || entity.isSpectator() || entity.isCreative()) continue;
            double deltaX = entity.getX() - headPos.x;
            double deltaZ = entity.getZ() - headPos.z;
            double distanceSq = deltaX * deltaX + deltaZ * deltaZ;
            double deltaY = entity.getY() - headPos.y;

            if (distanceSq >= 400 && deltaY <= yRange) { // 20 blocks away (20^2 = 400)
                if (distanceSq < closestDistanceSq) {
                    closestDistanceSq = distanceSq;
                    closestEntity = entity;
                }
            }
            else if (deltaY <= yRange) {
                if (distanceSq > fartestTooCloseDistanceSq) {
                    fartestTooCloseDistanceSq = distanceSq;
                    farthestTooCloseEntity = entity;
                }
            }
        }

        if(closestEntity == null & farthestTooCloseEntity == null) {
            closestDistanceSq = Double.MAX_VALUE;
            fartestTooCloseDistanceSq = 0;
            for (LivingEntity entity : nearbyEntities) {
                // do not retarget onto mobs outside the desert or underground
                if (!isDesertBiome(entity) || this.level().getBrightness(LightLayer.SKY, entity.blockPosition()) <= 0)
                    continue;
                double deltaX = entity.getX() - headPos.x;
                double deltaZ = entity.getZ() - headPos.z;
                double distanceSq = deltaX * deltaX + deltaZ * deltaZ;
                double deltaY = entity.getY() - headPos.y;

                if (distanceSq >= 400 && deltaY <= yRange) { // 20 blocks away (20 * 20 = 400)
                    if (distanceSq < closestDistanceSq) {
                        closestDistanceSq = distanceSq;
                        closestEntity = entity;
                    }
                } else if (deltaY <= yRange) {
                    if (distanceSq > fartestTooCloseDistanceSq) {
                        fartestTooCloseDistanceSq = distanceSq;
                        farthestTooCloseEntity = entity;
                    }
                }
            }
        }
        if(closestEntity == null) closestEntity = farthestTooCloseEntity;
        aggroTargetEntity = closestEntity;
        if(closestEntity == null) noTargetEscapeTimer++;
        else noTargetEscapeTimer = 0;
    }

    private boolean predictBreach(Level level, WormSegment head) {
        Vec3 targetedObjectPos = getTargetedObjectPos();
        if(targetedObjectPos != null && targetedObjectPos.y - head.getY() > 20) return false;
        Vec3 futurePos = head.position().add(head.getDirectionVector().scale(10 * Math.max(1, getWormSize().scale)));
        BlockPos futureBPos = new BlockPos((int)futurePos.x,(int)futurePos.y,(int)futurePos.z);
        return (!level.getBlockState(futureBPos).isSuffocating(level, futureBPos) && !level.getBlockState(futureBPos).is(Blocks.CAVE_AIR));
    }

    private void addWormSegment(float length, Vec3 dirVec, Vec3 scale) {
        if(!this.level().isClientSide()) {
            if (segments.isEmpty()) {
                WormSegment chainSegment = new WormSegment(ModEntities.WORM_SEGMENT.get(), level());
                chainSegment.setLength(length);
                chainSegment.setDirectionVector(dirVec);
                chainSegment.setVisualScale(scale);
                chainSegment.setOwnerEntityUUID(this.getUUID());
                Vec3 pos = position();
                chainSegment.moveTo(pos);
                segments.add(chainSegment);
                segmentsUUIDs.add(chainSegment.getUUID());
                level().addFreshEntity(chainSegment);
            } else {
                WormSegment chainSegment = new WormSegment(ModEntities.WORM_SEGMENT.get(), level());
                chainSegment.setLength(length);
                chainSegment.setDirectionVector(dirVec);
                chainSegment.setVisualScale(scale);
                chainSegment.setOwnerEntityUUID(this.getUUID());
                Vec3 pos = segments.get(segments.size() - 1).position();
                chainSegment.moveTo(pos);
                segments.add(chainSegment);
                segmentsUUIDs.add(chainSegment.getUUID());
                level().addFreshEntity(chainSegment);
            }
        }
        segmentCount++;
    }

    private void addHeadSegment(float length, Vec3 dirVec, Vec3 scale) {
        if(!this.level().isClientSide()) {
            if (segments.isEmpty()) {
                return;
            } else {
                WormSegment chainSegment = new WormHeadSegment(ModEntities.WORM_HEAD_SEGMENT.get(), level());
                chainSegment.setLength(length);
                chainSegment.setDirectionVector(dirVec);
                chainSegment.setVisualScale(scale);
                chainSegment.setOwnerEntityUUID(this.getUUID());
                Vec3 pos = segments.get(segments.size() - 1).position().add(dirVec.normalize().scale(length));
                chainSegment.moveTo(pos);
                segments.add(chainSegment);
                segmentsUUIDs.add(chainSegment.getUUID());
                level().addFreshEntity(chainSegment);
//                System.out.println("spawning head segment");
            }
        }
        segmentCount++;
    }

    @Override
    public void fabrik() {
        int i = 0;
        while(Math.abs(target.subtract(segments.get(segmentCount-1).position()).length()) > tolerance && i <= 10) {
            fabrikForward();
            i++;
        }
    }

    @Override
    public void applyAcceleration(Vec3 accel) {
        super.applyAcceleration(accel.scale(rage()));
        double topSpeed = getWormSize().speed * rage();
        if(targetV.length() > topSpeed) targetV = targetV.normalize().scale(topSpeed);
    }

    public void blastHit(int dmg) {
        if(head == null || (!mounted && !vulnerable) || escaping) return;
        vulnerable = false;
        int totalHealth = totalHealth();
        head.playSound(ModSounds.WORM_ROAR.get(), 10f * getWormSize().shakeRange / 100f, getWormSize().pitch);
        if((dmgTaken < totalHealth/3 && dmgTaken+dmg >= totalHealth/3) || (dmgTaken < 2*totalHealth/3 && dmgTaken+dmg >= 2*totalHealth/3)) {
            targetV = new Vec3(targetV.x*0.075, targetV.y+1.2, targetV.z*0.075);
            mountableTimer = 240;
            sonicBoom();
        }
        else targetV = new Vec3(targetV.x*0.2, targetV.y*0.2, targetV.z*0.2);

        dmgTaken+=dmg;
        // if mounted, any source of damage causes a tooth to drop and the worm to escape
        if(dmgTaken >= totalHealth || mounted) {
            sonicBoom();
            // on top of the sand, and safe from the other charges that go off with this one
            double toothY = Math.max(head.getY(), this.level().getHeight(Heightmap.Types.MOTION_BLOCKING, head.getBlockX(), head.getBlockZ()) + 0.5);
            ItemEntity toothItem = new ItemEntity(this.level(), head.getX(), toothY, head.getZ(), new ItemStack(ModItems.WORM_TOOTH.get(), 1));
            toothItem.setInvulnerable(true);
            this.level().addFreshEntity(toothItem);
            escaping = true;
        }
    }

    public void setAggroTargetEntity(LivingEntity target) {
        this.aggroTargetEntity = target;
    }

    @Override
    public void remove(RemovalReason pReason) {
        if(!level().isClientSide()) {
            for(int i=0; i<segments.size(); i++) if(segments.get(i) != null) segments.get(i).discard();
        }
        super.remove(pReason);
    }

    private void sinkHole(Vec3 pos) {
        if (rippleCooldown > 0) return;
        // no sink hole opens under a canal that holds
        double open = 8 * getWormSize().scale;
        if (WaterGrid.clearance(this.level().dimension().location().toString(), pos.x, pos.z, open) < open) return;
        rippleCooldown = 10;
        ripples.add(new Ripple(pos));
        SandSink.get((ServerLevel) this.level()).open((ServerLevel) this.level(), pos, getWormSize().scale);
    }

    private static final class Ripple {
        final Vec3 pos;
        int ticksLeft = 30;

        Ripple(Vec3 pos) {
            this.pos = pos;
        }
    }

    private void sonicBoom() {
        if(head == null) return;
        ServerLevel level = (ServerLevel) this.level();
        SandEffects.shockWave(level, head.position().add(0, head.getBbHeight() / 2, 0), getWormSize().scale);
        for (ServerPlayer player : level.players()) {
            if (player.distanceTo(head) <= getWormSize().shakeRange) ShakePayload.send(player, 80, 0.85f * getWormSize().shake, false);
        }
    }

    private Vec3 getTargetedObjectPos() {
        if(thumperTarget != null) {
            if (ShieldDecoy.humming(level(), thumperTarget)) return thumperTarget;
            BlockEntity thumper = this.level().getBlockEntity(BlockPos.containing(thumperTarget.x, thumperTarget.y, thumperTarget.z));
            if(thumper == null || thumper.getType() != ModBlockEntities.THUMPER_ENTITY.get()) thumperTarget = null;
            return thumperTarget;
        }
        if(aggroTargetEntity != null) return aggroTargetEntity.position();
        return null;
    }

    public void mountPlayer(Player player) {
        player.startRiding(segments.get(segmentCount - 3));
        mounted = true;
        rider = player;
    }

    @Override
    protected void readAdditionalSaveData(CompoundTag pCompound) {
        super.readAdditionalSaveData(pCompound);
        this.removed = pCompound.getBoolean("removed");
        // a worm saved before the sizes existed is an adult; an unknown name is drawn at random
        WormSize size = WormSize.byName(pCompound.getString("size"));
        if (size == null && segmentCount > 0) size = WormSize.ADULT;
        this.entityData.set(SIZE, size == null ? -1 : size.ordinal());
    }

    @Override
    protected void addAdditionalSaveData(CompoundTag pCompound) {
        super.addAdditionalSaveData(pCompound);
        pCompound.putBoolean("removed", removed);
        if (this.entityData.get(SIZE) >= 0) pCompound.putString("size", getWormSize().getSerializedName());
    }
}
