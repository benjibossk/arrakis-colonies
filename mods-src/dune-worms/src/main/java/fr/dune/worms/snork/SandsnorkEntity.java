package fr.dune.worms.snork;

import fr.dune.worms.entity.ModEntities;
import net.minecraft.core.particles.BlockParticleOption;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.chat.Component;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.Pose;
import net.minecraft.world.item.Item;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.phys.Vec3;

/**
 * A player buried under a shallow layer of sand, breathing through a sandsnork. They ride this still
 * entity, a little under the surface with their eyes just over it: nobody draws them, patrols do not
 * see them, the air is counted and sneaking brings them out. The ground is not touched.
 * The item and the places where one may bury are in dune_snork.js.
 */
public class SandsnorkEntity extends Entity {
    /** How far under the surface the feet are: the eyes (1.62) stay a third of a block above it. */
    public static final double DEPTH = 1.3;
    private static final int LIE_IN_WAIT = 100, COOLDOWN = 600, SURPRISE = 100, WATCH = 40;

    private int air;
    private Item item;
    /** Who has just come out, watched for WATCH ticks: nobody is left under the sand. */
    private ServerPlayer leaver;
    private int watch;

    public SandsnorkEntity(EntityType<? extends SandsnorkEntity> type, Level level) {
        super(type, level);
        noPhysics = true;
        setNoGravity(true);
    }

    /** Buries the player where they stand, with that many ticks of air. */
    public static boolean bury(ServerPlayer player, int air) {
        if (player.isPassenger() || player.isSpectator() || !player.isAlive()) return false;
        SandsnorkEntity snork = new SandsnorkEntity(ModEntities.SANDSNORK.get(), player.level());
        snork.air = air;
        snork.item = player.getMainHandItem().getItem();
        snork.setPos(player.getX(), player.getY() - DEPTH, player.getZ());
        snork.setYRot(player.getYRot());
        player.level().addFreshEntity(snork);
        if (!player.startRiding(snork, true)) {
            snork.discard();
            return false;
        }
        // whoever was after them loses them
        for (Mob mob : player.level().getEntitiesOfClass(Mob.class, player.getBoundingBox().inflate(48), m -> m.getTarget() == player)) {
            mob.setTarget(null);
            mob.getNavigation().stop();
        }
        snork.puff();
        return true;
    }

    public static boolean buried(Entity entity) {
        return entity.getVehicle() instanceof SandsnorkEntity;
    }

    private void puff() {
        ServerLevel level = (ServerLevel) level();
        double top = getY() + DEPTH;
        level.sendParticles(new BlockParticleOption(ParticleTypes.BLOCK, Blocks.SAND.defaultBlockState()),
                getX(), top + 0.2, getZ(), 40, 0.6, 0.2, 0.6, 0.05);
        level.playSound(null, getX(), top, getZ(), SoundEvents.SAND_BREAK, SoundSource.PLAYERS, 0.8f, 0.7f);
    }

    @Override
    public void tick() {
        super.tick();
        if (level().isClientSide()) return;
        if (leaver != null && getPassengers().isEmpty()) {
            if (--watch < 0 || leaver.isRemoved() || !leaver.isAlive() || leaver.isPassenger()) discard();
            else if (under(leaver)) lift(leaver);
            return;
        }
        if (!(getFirstPassenger() instanceof ServerPlayer player) || !player.isAlive()) {
            discard();
            return;
        }
        if (air % 20 == 0) player.displayClientMessage(Component.translatable("dune.snk.air", air / 20), true);
        if (--air < 0) {
            player.displayClientMessage(Component.translatable("dune.snk.out"), true);
            player.stopRiding();
        }
    }

    /** Out of the sand: after lying in wait long enough, the first blows count double. */
    @Override
    protected void removePassenger(Entity passenger) {
        super.removePassenger(passenger);
        if (level().isClientSide() || !(passenger instanceof ServerPlayer player)) return;
        if (item != null) player.getCooldowns().addCooldown(item, COOLDOWN);
        if (player.isAlive() && tickCount >= LIE_IN_WAIT) {
            player.addEffect(new MobEffectInstance(MobEffects.DAMAGE_BOOST, SURPRISE, 1, false, false));
        }
        puff();
        // some ways out (a vehicle taken away, removeVehicle) leave the rider where they are
        if (player.isAlive() && under(player)) lift(player);
        leaver = player;
        watch = WATCH;
        // not discarded here: the game asks a vehicle that is still there where to put the rider down
        // (getDismountLocationForPassenger), and leaves them under the sand otherwise. tick() clears it.
    }

    /** Still in the hole: over this mound, with the feet under its surface. */
    private boolean under(ServerPlayer player) {
        return player.level() == level() && Math.abs(player.getX() - getX()) < 1 && Math.abs(player.getZ() - getZ()) < 1
                && player.getY() < getY() + DEPTH - 0.2 && player.getY() > getY() - 3
                && !level().noCollision(player, player.getDimensions(Pose.STANDING).makeBoundingBox(player.position()));
    }

    private void lift(ServerPlayer player) {
        Vec3 out = getDismountLocationForPassenger(player);
        player.setPos(out.x, out.y, out.z);
        if (player.connection != null) player.connection.teleport(out.x, out.y, out.z, player.getYRot(), player.getXRot());
    }

    @Override
    protected void positionRider(Entity passenger, Entity.MoveFunction move) {
        if (hasPassenger(passenger)) move.accept(passenger, getX(), getY(), getZ());
    }

    @Override
    public Vec3 getDismountLocationForPassenger(LivingEntity passenger) {
        Vec3 out = new Vec3(getX(), getY() + DEPTH, getZ());
        // the sand may have piled up meanwhile (storm, a block set down on the mound)
        for (int up = 0; up < 4; up++) {
            Vec3 spot = out.add(0, up, 0);
            if (level().noCollision(passenger, passenger.getDimensions(Pose.STANDING).makeBoundingBox(spot))) return spot;
        }
        return out;
    }

    @Override
    public boolean shouldRiderSit() {
        return false;
    }

    @Override
    protected void defineSynchedData(SynchedEntityData.Builder builder) {}
    @Override
    protected void readAdditionalSaveData(CompoundTag tag) {}
    @Override
    protected void addAdditionalSaveData(CompoundTag tag) {}
    @Override
    public boolean shouldRenderAtSqrDistance(double distance) { return distance < 96 * 96; }
}
