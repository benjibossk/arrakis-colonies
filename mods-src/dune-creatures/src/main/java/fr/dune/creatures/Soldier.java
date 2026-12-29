package fr.dune.creatures;

import java.util.EnumSet;
import java.util.UUID;
import javax.annotation.Nullable;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.world.DifficultyInstance;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.MobSpawnType;
import net.minecraft.world.entity.SpawnGroupData;
import net.minecraft.world.entity.ai.attributes.AttributeSupplier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.ai.goal.FloatGoal;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.ai.goal.LookAtPlayerGoal;
import net.minecraft.world.entity.ai.goal.MeleeAttackGoal;
import net.minecraft.world.entity.ai.goal.RandomLookAroundGoal;
import net.minecraft.world.entity.ai.goal.RandomStrollGoal;
import net.minecraft.world.entity.ai.goal.RangedAttackGoal;
import net.minecraft.world.entity.ai.goal.target.HurtByTargetGoal;
import net.minecraft.world.entity.ai.goal.target.NearestAttackableTargetGoal;
import net.minecraft.world.entity.monster.Monster;
import net.minecraft.world.entity.monster.RangedAttackMob;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.AbstractArrow;
import net.minecraft.world.entity.projectile.Arrow;
import net.minecraft.world.phys.Vec3;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.LevelReader;
import net.minecraft.world.level.ServerLevelAccessor;
import net.minecraft.world.level.levelgen.Heightmap;

public class Soldier extends Monster implements RangedAttackMob {
    private static final float SHOT_SPEED = 3.9F;
    private static final int SHOT_TICKS = 40;

    public final Troop troop;

    /** A soldier of an army (dune_front.js). Empty side: a patrol soldier, who behaves as before. */
    private String side = ""; // "ours" or "theirs"
    private String group = "";
    private String order = "hold"; // "follow", "hold", "attack" or "escort"
    private BlockPos post; // where the order keeps the soldier; also the place of an attack
    private UUID leader; // the player followed, or the cart escorted
    private boolean noShot; // the depot has no gunpowder left

    public Soldier(EntityType<? extends Soldier> type, Level level, Troop troop) {
        super(type, level);
        this.troop = troop;
        this.xpReward = troop == Troop.SARDAUKAR || troop == Troop.HARKONNEN_OVERSEER ? 12 : 5;
        if (level != null && !level.isClientSide) {
            addGoals();
            var item = BuiltInRegistries.ITEM.get(ResourceLocation.fromNamespaceAndPath("dune", troop.weapon));
            setItemSlot(EquipmentSlot.MAINHAND, new ItemStack(item == Items.AIR ? Items.IRON_SWORD : item));
            setDropChance(EquipmentSlot.MAINHAND, 0.03F);
        }
    }

    static AttributeSupplier.Builder attributes(Troop troop) {
        return Monster.createMonsterAttributes()
                .add(Attributes.MAX_HEALTH, troop.health)
                .add(Attributes.ARMOR, troop.armor)
                .add(Attributes.MOVEMENT_SPEED, troop.speed)
                .add(Attributes.ATTACK_DAMAGE, troop.damage)
                .add(Attributes.FOLLOW_RANGE, 28)
                .add(Attributes.STEP_HEIGHT, 1.0);
    }

    // Not registerGoals(): it runs before the troop is known
    private void addGoals() {
        goalSelector.addGoal(0, new FloatGoal(this));
        goalSelector.addGoal(1, new FollowOrder());
        goalSelector.addGoal(2, troop.ranged()
                ? new RangedAttackGoal(this, 1.0, 30, 45, 18)
                : new MeleeAttackGoal(this, 1.15, false));
        goalSelector.addGoal(4, new FollowLeader());
        goalSelector.addGoal(5, new RandomStrollGoal(this, 0.75, 50, false) {
            @Override
            public boolean canUse() {
                return side.isEmpty() && super.canUse();
            }
        });
        goalSelector.addGoal(6, new LookAtPlayerGoal(this, Player.class, 10));
        goalSelector.addGoal(7, new RandomLookAroundGoal(this));
        targetSelector.addGoal(1, new HurtByTargetGoal(this) {
            @Override
            protected void alertOther(Mob other, LivingEntity target) {
                if (isAlliedTo(other)) {
                    super.alertOther(other, target);
                }
            }
        }.setAlertOthers());
        targetSelector.addGoal(2, new NearestAttackableTargetGoal<>(this, Player.class, 10, true, false,
                target -> target instanceof Player player && (side.isEmpty() ? Relations.hostile(troop.house, player)
                        : side.equals("theirs") && player.getTags().contains("dune_front_fighter"))));
        targetSelector.addGoal(3, new NearestAttackableTargetGoal<>(this, Soldier.class, 20, true, false,
                target -> target instanceof Soldier other && opposes(other)));
    }

    /** In a battle the side decides; between patrols, the Houses. */
    private boolean opposes(Soldier other) {
        return side.isEmpty() || other.side.isEmpty()
                ? Relations.enemies(troop.house, other.troop.house) : !side.equals(other.side);
    }

    /** Sets or changes the order. Called by the scripts. */
    public void frontOrder(String order, double x, double y, double z, String player) {
        this.order = order;
        post = BlockPos.containing(x, y, z);
        leader = player.isEmpty() ? null : UUID.fromString(player);
        setTarget(null);
        getNavigation().stop();
    }

    public void frontNoShot(boolean value) {
        noShot = value;
    }

    public String frontOrderName() {
        return order;
    }

    @Override
    public void addAdditionalSaveData(CompoundTag tag) {
        super.addAdditionalSaveData(tag);
        if (side.isEmpty()) {
            return;
        }
        tag.putString("DuneSide", side);
        tag.putString("DuneGroup", group);
        tag.putString("DuneOrder", order);
        tag.putBoolean("DuneNoShot", noShot);
        if (post != null) {
            tag.putIntArray("DunePost", new int[] {post.getX(), post.getY(), post.getZ()});
        }
        if (leader != null) {
            tag.putUUID("DuneLeader", leader);
        }
    }

    @Override
    public void readAdditionalSaveData(CompoundTag tag) {
        super.readAdditionalSaveData(tag);
        side = tag.getString("DuneSide");
        group = tag.getString("DuneGroup");
        order = tag.contains("DuneOrder") ? tag.getString("DuneOrder") : "hold";
        noShot = tag.getBoolean("DuneNoShot");
        int[] p = tag.getIntArray("DunePost");
        post = p.length == 3 ? new BlockPos(p[0], p[1], p[2]) : null;
        leader = tag.hasUUID("DuneLeader") ? tag.getUUID("DuneLeader") : null;
        if (!side.isEmpty()) {
            setPersistenceRequired(); // an army does not vanish when the players walk away
        }
    }

    @Override
    public boolean canAttack(LivingEntity target) {
        if (!side.isEmpty()) {
            if (target instanceof Soldier other && !opposes(other)) {
                return false;
            }
            if (side.equals("ours") && target instanceof Player) {
                return false;
            }
        }
        return super.canAttack(target);
    }

    @Override
    public boolean isAlliedTo(Entity other) {
        if (!side.isEmpty() && other instanceof Soldier soldier && !soldier.side.isEmpty()) {
            return side.equals(soldier.side);
        }
        return other instanceof Soldier soldier && soldier.troop.house == troop.house
                || other instanceof Animal animal && animal.species == Species.WAR_HOUND
                        && troop.house == Troop.House.HARKONNEN
                || super.isAlliedTo(other);
    }

    @Override
    public SpawnGroupData finalizeSpawn(ServerLevelAccessor level, DifficultyInstance difficulty, MobSpawnType reason,
                                        @Nullable SpawnGroupData data) {
        if (reason == MobSpawnType.NATURAL) {
            bringEscort(level);
        }
        return super.finalizeSpawn(level, difficulty, reason, data);
    }

    /** The game places one soldier; the rest of the patrol comes with that soldier. */
    private void bringEscort(ServerLevelAccessor level) {
        int count = 1 + random.nextInt(troop.house == Troop.House.CORRINO ? 2 : 3);
        for (int i = 0; i < count; i++) {
            place(level, DuneCreatures.type(troop.escort(random)));
        }
        if (troop.house == Troop.House.HARKONNEN && random.nextInt(4) == 0) {
            place(level, DuneCreatures.type(Species.WAR_HOUND));
        }
    }

    private void place(ServerLevelAccessor level, EntityType<? extends Mob> type) {
        int x = getBlockX() + random.nextInt(9) - 4;
        int z = getBlockZ() + random.nextInt(9) - 4;
        if (!level.hasChunk(x >> 4, z >> 4)) {
            return;
        }
        int y = level.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, x, z);
        if (Math.abs(y - getBlockY()) > 5 || !level.getFluidState(new BlockPos(x, y - 1, z)).isEmpty()) {
            return;
        }
        Mob mob = type.create(level.getLevel());
        if (mob != null) {
            mob.moveTo(x + 0.5, y, z + 0.5, random.nextFloat() * 360, 0);
            if (level.noCollision(mob)) {
                level.addFreshEntityWithPassengers(mob);
            }
        }
    }

    @Override
    public void performRangedAttack(LivingEntity target, float power) {
        if (noShot) {
            return;
        }
        boolean lasgun = troop.weapon.equals("fusil_lasgun");
        Arrow shot = new Arrow(level(), this, new ItemStack(Items.ARROW), null) {
            @Override
            public void tick() {
                super.tick();
                if (tickCount > SHOT_TICKS) {
                    discard();
                }
            }

            @Override
            protected boolean canHitEntity(Entity hit) {
                // a volley of an army passes through its own side, the players it fights for included
                return super.canHitEntity(hit)
                        && !(!side.isEmpty() && hit instanceof Soldier other && !opposes(other))
                        && !(side.equals("ours") && hit instanceof Player);
            }
        };
        shot.pickup = AbstractArrow.Pickup.DISALLOWED;
        shot.setNoGravity(true);
        shot.setBaseDamage(lasgun ? 1.6 : 1.0);
        shot.addTag("dune_tir"); // read by the scripts and by the dune_pillards mod
        if (lasgun) {
            shot.addTag("dune_lasgun");
        }
        shot.shoot(target.getX() - getX(), target.getY(0.6) - shot.getY(), target.getZ() - getZ(), SHOT_SPEED, 2.5F);
        playSound(SoundEvents.CROSSBOW_SHOOT, 1.0F, 1.2F);
        level().addFreshEntity(shot);
    }

    @Override
    public float getWalkTargetValue(BlockPos pos, LevelReader level) {
        return 0;
    }

    /** Patrols walk in daylight: the shorter life of vanilla monsters in the sun is not for them. */
    @Override
    protected void updateNoActionTime() {
    }

    @Override
    public boolean isPreventingPlayerRest(Player player) {
        return Relations.hostile(troop.house, player);
    }

    @Override
    protected SoundEvent getHurtSound(DamageSource source) {
        return SoundEvents.PLAYER_HURT;
    }

    @Override
    protected SoundEvent getDeathSound() {
        return SoundEvents.PLAYER_DEATH;
    }

    /**
     * The order comes before the fight: a soldier who holds a post does not chase further than 12 blocks from
     * it, one who follows stays with the player, one who attacks walks to the place and then holds it, one who
     * escorts keeps his place around a moving cart (dune_convoy.js), and one who marches goes to his place and only
     * turns to a foe he sees and can strike or shoot from where he is (dune_siege.js). One who pushes does not even stop
     * to shoot: a rifleman who sees a guard over a wall would stand there for ever.
     */
    private final class FollowOrder extends Goal {
        private static final int CHASE = 12;
        private static final int REACH = 32; // further than this, a follower stops and holds
        private static final int ESCORT_REACH = 56; // a cart may be ordered from 48 blocks away
        private static final double STRIKE = 3.5, SHOOT = 16; // a marching soldier stops for a foe this near
        private Vec3 to;

        FollowOrder() {
            setFlags(EnumSet.of(Flag.MOVE));
        }

        private Vec3 destination() {
            if (side.isEmpty() || post == null) {
                return null;
            }
            boolean busy = getTarget() != null;
            if (order.equals("follow")) {
                Player player = leader == null ? null : level().getPlayerByUUID(leader);
                if (player == null || !player.isAlive() || distanceTo(player) > REACH) {
                    order = "hold";
                    post = blockPosition();
                    return null;
                }
                post = player.blockPosition();
                return distanceTo(player) > (busy ? CHASE : 4) ? player.position() : null;
            }
            if (order.equals("escort")) {
                Entity cart = leader == null ? null : ((ServerLevel) level()).getEntity(leader);
                if (cart == null || !cart.isAlive() || distanceTo(cart) > ESCORT_REACH) {
                    order = "hold";
                    post = blockPosition();
                    return null;
                }
                post = cart.blockPosition();
                double angle = getId() * 2.4; // spreads the men around the cart
                Vec3 beside = cart.position().add(Math.cos(angle) * 4, 0, Math.sin(angle) * 4);
                return Math.hypot(getX() - beside.x, getZ() - beside.z) > (busy ? CHASE : 2.5) ? beside : null;
            }
            Vec3 place = Vec3.atBottomCenterOf(post);
            double far = Math.hypot(getX() - place.x, getZ() - place.z);
            if (order.equals("push")) {
                return far > 2.5 ? place : null;
            }
            if (order.equals("march")) {
                // never turned aside by a foe behind a wall: the melee goal would walk him into it, to and fro
                boolean atHand = busy && hasLineOfSight(getTarget())
                        && (troop.ranged() ? far <= CHASE && distanceTo(getTarget()) < SHOOT : distanceTo(getTarget()) < STRIKE);
                return !atHand && far > 2.5 ? place : null;
            }
            if (order.equals("attack")) {
                if (far < 6) {
                    order = "hold";
                    return null;
                }
                return busy && distanceTo(getTarget()) < 10 ? null : place;
            }
            return far > (busy ? CHASE : 2.5) ? place : null;
        }

        @Override
        public boolean canUse() {
            if ((tickCount + getId()) % 10 != 0) {
                return false;
            }
            to = destination();
            return to != null;
        }

        @Override
        public boolean canContinueToUse() {
            return to != null;
        }

        @Override
        public boolean requiresUpdateEveryTick() {
            return true;
        }

        @Override
        public void start() {
            walk();
        }

        @Override
        public void tick() {
            if ((tickCount + getId()) % 10 == 0) {
                to = destination();
                if (to != null) {
                    walk();
                }
            }
        }

        private void walk() {
            // a target out of reach is dropped, or the soldier would turn back to it at once
            if (getTarget() != null && !order.equals("attack")) {
                setTarget(null);
            }
            getNavigation().moveTo(to.x, to.y, to.z, 1.1);
        }

        @Override
        public void stop() {
            getNavigation().stop();
        }
    }

    /** The leader is the soldier of the same House with the lowest id nearby: nothing to save or to replace. */
    private final class FollowLeader extends Goal {
        private Soldier leader;

        FollowLeader() {
            setFlags(EnumSet.of(Flag.MOVE));
        }

        @Override
        public boolean canUse() {
            if (!side.isEmpty() || getTarget() != null || random.nextInt(reducedTickDelay(20)) != 0) {
                return false;
            }
            leader = Soldier.this;
            for (Soldier other : level().getEntitiesOfClass(Soldier.class, getBoundingBox().inflate(24, 8, 24))) {
                if (other.troop.house == troop.house && other.getId() < leader.getId()) {
                    leader = other;
                }
            }
            return leader != Soldier.this && distanceToSqr(leader) > 36;
        }

        @Override
        public boolean canContinueToUse() {
            return getTarget() == null && leader.isAlive() && !getNavigation().isDone() && distanceToSqr(leader) > 9;
        }

        @Override
        public void start() {
            getNavigation().moveTo(leader, 0.95);
        }

        @Override
        public void stop() {
            getNavigation().stop();
        }
    }
}
