package fr.dune.creatures;

import java.util.EnumSet;
import javax.annotation.Nullable;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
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
        goalSelector.addGoal(2, troop.ranged()
                ? new RangedAttackGoal(this, 1.0, 30, 45, 18)
                : new MeleeAttackGoal(this, 1.15, false));
        goalSelector.addGoal(4, new FollowLeader());
        goalSelector.addGoal(5, new RandomStrollGoal(this, 0.75, 50, false));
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
                target -> target instanceof Player player && Relations.hostile(troop.house, player)));
        targetSelector.addGoal(3, new NearestAttackableTargetGoal<>(this, Soldier.class, 20, true, false,
                target -> target instanceof Soldier other && Relations.enemies(troop.house, other.troop.house)));
    }

    @Override
    public boolean isAlliedTo(Entity other) {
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
        boolean lasgun = troop.weapon.equals("fusil_lasgun");
        Arrow shot = new Arrow(level(), this, new ItemStack(Items.ARROW), null) {
            @Override
            public void tick() {
                super.tick();
                if (tickCount > SHOT_TICKS) {
                    discard();
                }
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

    /** The leader is the soldier of the same House with the lowest id nearby: nothing to save or to replace. */
    private final class FollowLeader extends Goal {
        private Soldier leader;

        FollowLeader() {
            setFlags(EnumSet.of(Flag.MOVE));
        }

        @Override
        public boolean canUse() {
            if (getTarget() != null || random.nextInt(reducedTickDelay(20)) != 0) {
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
