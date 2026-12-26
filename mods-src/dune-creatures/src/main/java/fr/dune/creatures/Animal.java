package fr.dune.creatures;

import net.minecraft.core.BlockPos;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.util.Mth;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.MobCategory;
import net.minecraft.world.entity.MoverType;
import net.minecraft.world.entity.PathfinderMob;
import net.minecraft.world.entity.Pose;
import net.minecraft.world.entity.ai.attributes.AttributeSupplier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.ai.goal.AvoidEntityGoal;
import net.minecraft.world.entity.ai.goal.FloatGoal;
import net.minecraft.world.entity.ai.goal.LeapAtTargetGoal;
import net.minecraft.world.entity.ai.goal.LookAtPlayerGoal;
import net.minecraft.world.entity.ai.goal.MeleeAttackGoal;
import net.minecraft.world.entity.ai.goal.PanicGoal;
import net.minecraft.world.entity.ai.goal.RandomLookAroundGoal;
import net.minecraft.world.entity.ai.goal.WaterAvoidingRandomStrollGoal;
import net.minecraft.world.entity.ai.goal.target.HurtByTargetGoal;
import net.minecraft.world.entity.ai.goal.target.NearestAttackableTargetGoal;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.ItemUtils;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.alchemy.PotionContents;
import net.minecraft.world.item.alchemy.Potions;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.phys.Vec3;

/** Every animal that walks or flies. */
public class Animal extends PathfinderMob {
    public final Species species;
    // flight: circles around a point that drifts
    private Vec3 center;
    private double angle;
    private double radius;
    private double altitude;
    // the messenger: the place it is sent to, and the ticks since the last order
    private Vec3 post;
    private int orphan;
    private int underway;

    public Animal(EntityType<? extends Animal> type, Level level, Species species) {
        super(type, level);
        this.species = species;
        this.xpReward = species.nature == Species.Nature.HOSTILE ? 5 : 1;
        if (flies()) {
            setNoGravity(true);
        }
        if (level != null && !level.isClientSide) {
            addGoals();
        }
    }

    static AttributeSupplier.Builder attributes(Species species) {
        return Mob.createMobAttributes()
                .add(Attributes.MAX_HEALTH, species.health)
                .add(Attributes.MOVEMENT_SPEED, species.speed)
                .add(Attributes.ATTACK_DAMAGE, species.damage)
                .add(Attributes.ATTACK_KNOCKBACK, species == Species.CALADAN_BULL ? 1.5 : 0)
                .add(Attributes.STEP_HEIGHT, 1.0)
                .add(Attributes.FOLLOW_RANGE, 20);
    }

    boolean flies() {
        return species.nature == Species.Nature.FLYING;
    }

    private void addGoals() {
        if (flies()) {
            return;
        }
        goalSelector.addGoal(0, new FloatGoal(this));
        switch (species.nature) {
            case SHY -> {
                goalSelector.addGoal(1, new PanicGoal(this, 1.5));
                goalSelector.addGoal(3, new AvoidEntityGoal<>(this, Player.class, 7, 1.15, 1.45,
                        player -> !player.isCrouching()));
            }
            case NEUTRAL -> {
                goalSelector.addGoal(2, new MeleeAttackGoal(this, 1.6, true));
                targetSelector.addGoal(1, new HurtByTargetGoal(this));
            }
            case HOSTILE -> {
                goalSelector.addGoal(1, new LeapAtTargetGoal(this, 0.35F));
                goalSelector.addGoal(2, new MeleeAttackGoal(this, 1.2, true));
                targetSelector.addGoal(1, new HurtByTargetGoal(this).setAlertOthers());
                targetSelector.addGoal(2, new NearestAttackableTargetGoal<>(this, Player.class, 10, true, false,
                        target -> target instanceof Player player && preys(player)));
            }
            default -> {
            }
        }
        goalSelector.addGoal(5, new WaterAvoidingRandomStrollGoal(this, 0.8));
        goalSelector.addGoal(6, new LookAtPlayerGoal(this, Player.class, 8));
        goalSelector.addGoal(7, new RandomLookAroundGoal(this));
    }

    private boolean preys(Player player) {
        return species != Species.WAR_HOUND || Relations.hostile(Troop.House.HARKONNEN, player);
    }

    @Override
    public boolean isAlliedTo(Entity other) {
        return species == Species.WAR_HOUND && other instanceof Soldier soldier
                && soldier.troop.house == Troop.House.HARKONNEN
                || other instanceof Animal animal && animal.species == species
                || super.isAlliedTo(other);
    }

    @Override
    public boolean doHurtTarget(Entity target) {
        boolean hit = super.doHurtTarget(target);
        if (hit && species == Species.SCORPION && target instanceof LivingEntity living) {
            living.addEffect(new MobEffectInstance(MobEffects.POISON, 100), this);
        }
        return hit;
    }

    /** A sandtrout is full of water: a bottle takes it all. */
    @Override
    protected InteractionResult mobInteract(Player player, InteractionHand hand) {
        ItemStack held = player.getItemInHand(hand);
        if (species != Species.SANDTROUT || !held.is(Items.GLASS_BOTTLE) || !isAlive()) {
            return super.mobInteract(player, hand);
        }
        if (!level().isClientSide) {
            player.setItemInHand(hand, ItemUtils.createFilledResult(held, player,
                    PotionContents.createItemStack(Items.POTION, Potions.WATER)));
            playSound(SoundEvents.BOTTLE_FILL, 1, 1);
            discard();
        }
        return InteractionResult.sidedSuccess(level().isClientSide);
    }

    // ---------- flight ----------

    @Override
    protected void customServerAiStep() {
        super.customServerAiStep();
        if (!flies()) {
            return;
        }
        if (species == Species.MESSENGER) {
            carry();
            return;
        }
        if (center == null || horizontalCollision || random.nextInt(400) == 0) {
            double turn = random.nextDouble() * Math.PI * 2;
            boolean bat = species == Species.CIELAGO;
            radius = bat ? 4 + random.nextInt(6) : 10 + random.nextInt(12);
            altitude = bat ? 3 + random.nextInt(5) : 12 + random.nextInt(12);
            center = position().add(Math.cos(turn) * radius, 0, Math.sin(turn) * radius);
            angle = turn + Math.PI;
        }
        double speed = species.speed * (hurtTime > 0 ? 1.6 : 1);
        angle += speed / radius;
        int ground = level().getHeight(Heightmap.Types.MOTION_BLOCKING, getBlockX(), getBlockZ());
        Vec3 goal = new Vec3(center.x + Math.cos(angle) * radius, ground + altitude, center.z + Math.sin(angle) * radius);
        Vec3 wanted = goal.subtract(position());
        double climb = Math.max(-0.15, Math.min(0.2, wanted.y * 0.08));
        Vec3 flat = new Vec3(wanted.x, 0, wanted.z);
        flat = flat.lengthSqr() < 1.0E-4 ? Vec3.ZERO : flat.normalize().scale(Math.min(speed, flat.length()));
        Vec3 next = getDeltaMovement().lerp(flat.add(0, climb, 0), 0.15);
        setDeltaMovement(next);
        if (next.horizontalDistanceSqr() > 1.0E-4) {
            float yaw = (float) Math.toDegrees(Math.atan2(-next.x, next.z));
            face(yaw);
        }
        // a cielago hides from the day
        if (species == Species.CIELAGO && level().isDay() && !hasCustomName() && random.nextInt(200) == 0
                && level().getNearestPlayer(this, 24) == null) {
            discard();
        }
    }

    @Override
    public void travel(Vec3 input) {
        if (!flies()) {
            super.travel(input);
        } else if (isControlledByLocalInstance()) {
            move(MoverType.SELF, getDeltaMovement());
            calculateEntityAnimation(false);
        }
    }

    /** Order of the server script, once a second: fly to this place and sit there. */
    public void messengerFly(double x, double y, double z) {
        Vec3 place = new Vec3(x, y, z);
        if (!place.equals(post)) {
            post = place;
            underway = 0;
        }
        orphan = 0;
    }

    private void carry() {
        // one minute without an order: its message is over
        if (++orphan > 1200) {
            discard();
            return;
        }
        if (post == null) {
            setDeltaMovement(Vec3.ZERO);
            return;
        }
        Vec3 wanted = post.subtract(position());
        double far = wanted.horizontalDistance();
        // ten seconds on the way: something is between them
        if (wanted.lengthSqr() < 0.03 || ++underway > 200) {
            underway = 0;
            if (wanted.lengthSqr() > 1.0E-6) {
                setPos(post);
            }
            setDeltaMovement(Vec3.ZERO);
            setPose(Pose.SITTING);
            return;
        }
        setPose(Pose.STANDING);
        Vec3 next;
        if (far < 2.5 && !horizontalCollision) {
            next = wanted.scale(Math.min(0.25, species.speed / wanted.length()));
        } else {
            // over the ground, then down on the place; up along a wall
            int ground = level().getHeight(Heightmap.Types.MOTION_BLOCKING, getBlockX(), getBlockZ());
            double climb = horizontalCollision ? 0.35
                    : Mth.clamp((Math.max(post.y, ground) + 2.5 - getY()) * 0.15, -0.3, 0.35);
            double speed = species.speed / Math.max(far, 0.01);
            next = getDeltaMovement().lerp(new Vec3(wanted.x * speed, climb, wanted.z * speed), 0.3);
        }
        setDeltaMovement(next);
        if (next.horizontalDistanceSqr() > 1.0E-4) {
            face((float) Math.toDegrees(Math.atan2(-next.x, next.z)));
        }
    }

    private void face(float yaw) {
        setYRot(yaw);
        yBodyRot = yaw;
        yHeadRot = yaw;
    }

    @Override
    public boolean isPushable() {
        return species != Species.MESSENGER && super.isPushable();
    }

    @Override
    protected void checkFallDamage(double y, boolean onGround, BlockState state, BlockPos pos) {
        if (!flies()) {
            super.checkFallDamage(y, onGround, state, pos);
        }
    }

    // ---------- life ----------

    /** Animals of the land stay; the small life and the hunters come and go. */
    @Override
    public boolean removeWhenFarAway(double distance) {
        return species.category != MobCategory.CREATURE && species != Species.MESSENGER;
    }

    @Override
    protected boolean shouldDespawnInPeaceful() {
        return species.nature == Species.Nature.HOSTILE;
    }

    @Override
    protected SoundEvent getAmbientSound() {
        return species.ambient;
    }

    @Override
    public int getAmbientSoundInterval() {
        return 240;
    }

    @Override
    protected SoundEvent getHurtSound(DamageSource source) {
        return species.hurt;
    }

    @Override
    protected SoundEvent getDeathSound() {
        return species.hurt;
    }

    @Override
    protected float getSoundVolume() {
        return 0.6F;
    }
}
