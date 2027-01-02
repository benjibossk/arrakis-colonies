package fr.dune.vehicles;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import net.minecraft.nbt.StringTag;
import net.minecraft.nbt.Tag;
import net.minecraft.core.BlockPos;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.ListTag;
import net.minecraft.network.chat.Component;
import net.minecraft.network.syncher.EntityDataAccessor;
import net.minecraft.network.syncher.EntityDataSerializers;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.tags.FluidTags;
import net.minecraft.tags.TagKey;
import net.minecraft.util.Mth;
import net.minecraft.world.Containers;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.SimpleContainer;
import net.minecraft.world.SimpleMenuProvider;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityDimensions;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.MoverType;
import net.minecraft.world.entity.Pose;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.vehicle.DismountHelper;
import net.minecraft.world.inventory.ChestMenu;
import net.minecraft.world.inventory.MenuType;
import net.minecraft.world.item.DyeColor;
import net.minecraft.world.item.DyeItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.component.CustomData;
import net.minecraft.world.item.component.CustomModelData;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import net.minecraft.world.phys.shapes.CollisionContext;

/**
 * One entity class for all the vehicles. Movement follows the vanilla boat model: the client of the
 * controlling passenger simulates and sends the position, the server validates it. Without a driver the
 * server simulates. Fuel, health, inventory and worm sign are server side only.
 */
public class VehicleEntity extends Entity {
    public static final int MAX_FUEL = KitRules.TANK;
    public static final String[] VARIANTS = {"neutral", "harkonnen", "atreides", "smugglers"};
    private static final String[] PLAIN = {"neutral"};

    private static final EntityDataAccessor<Integer> FUEL =
            SynchedEntityData.defineId(VehicleEntity.class, EntityDataSerializers.INT);
    private static final EntityDataAccessor<Float> HEALTH =
            SynchedEntityData.defineId(VehicleEntity.class, EntityDataSerializers.FLOAT);
    private static final EntityDataAccessor<Integer> VARIANT =
            SynchedEntityData.defineId(VehicleEntity.class, EntityDataSerializers.INT);

    /** Mask of the fitted kits: the driving client needs it for the speed, everyone for the model. */
    private static final EntityDataAccessor<Integer> KITS =
            SynchedEntityData.defineId(VehicleEntity.class, EntityDataSerializers.INT);

    private final VehicleKind kind;
    /** The fitted kits in the order they went on, server side. */
    private final List<Kit> fitted = new ArrayList<>();
    private final SimpleContainer trunk = new SimpleContainer(27) {
        @Override
        public boolean stillValid(Player player) {
            return !VehicleEntity.this.isRemoved() && player.distanceToSqr(VehicleEntity.this) < 64.0;
        }
    };

    // Driver input, filled on the driving client only.
    private boolean inputForward;
    private boolean inputBack;
    private boolean inputLeft;
    private boolean inputRight;
    private boolean inputUp;
    private boolean inputDown;
    private float speed;

    /** Position at the previous server tick: a driven vehicle moves between ticks, so xo is useless there. */
    private Vec3 lastServerPos;
    /** The driving client sends the position: a tick without news of it is not a halt. */
    private static final int STILL_AFTER = 10;
    private int rolling;
    /** Sled: ticks left at climbing pace (driving client). */
    private int climbing;
    /** Sled: ticks left during which followers of a new pilot step aboard (server). */
    private int boarding;

    private int lerpSteps;
    private double lerpX;
    private double lerpY;
    private double lerpZ;
    private double lerpYRot;
    private double lerpXRot;

    /** About 23 degrees: the widest turn that keeps the front wheels clear of the bodies. */
    private static final float MAX_STEER = 0.4F;

    // Animation state, only meaningful on clients.
    public float wheelAngle;
    public float wheelAngleO;
    /** Front wheels, radians, to the right when positive. */
    public float steer;
    public float steerO;
    public float flapPhase;
    public float flapPhaseO;
    /** Spotter: 1 on its legs, 0 folded. */
    public float stance = 1;
    public float stanceO = 1;
    private int still;
    /** Spotter: angle of the turbine, and how fast it turns. */
    public float spin;
    public float spinO;
    private float spinRate;

    public VehicleEntity(EntityType<? extends VehicleEntity> type, Level level, VehicleKind kind) {
        super(type, level);
        this.kind = kind;
        this.blocksBuilding = true;
        this.entityData.set(HEALTH, kind.maxHealth);
    }

    public VehicleKind kind() {
        return kind;
    }

    public int fuel() {
        return entityData.get(FUEL);
    }

    private void setFuel(int fuel) {
        entityData.set(FUEL, Mth.clamp(fuel, 0, maxFuel()));
    }

    public int maxFuel() {
        return KitRules.maxFuel(kitMask());
    }

    public float maxHealth() {
        return KitRules.maxHealth(kind.maxHealth, kitMask());
    }

    public int kitMask() {
        return entityData.get(KITS);
    }

    /** A copy: the kits only change through {@link VehicleKits}. */
    List<Kit> kits() {
        return new ArrayList<>(fitted);
    }

    void setKits(List<Kit> kits) {
        float oldMax = maxHealth();
        fitted.clear();
        int mask = 0;
        for (Kit kit : kits) {
            fitted.add(kit);
            mask |= kit.bit();
        }
        entityData.set(KITS, mask);
        entityData.set(HEALTH, KitRules.rescale(health(), oldMax, maxHealth()));
        setFuel(fuel());
        fitTrunk();
    }

    /** After a bag came off: stows what can be stowed in the slots left, drops the rest. */
    private void fitTrunk() {
        int slots = KitRules.trunkSlots(kind.id, kitMask());
        if (level().isClientSide || slots >= trunk.getContainerSize()) {
            return;
        }
        for (int from = slots; from < trunk.getContainerSize(); from++) {
            ItemStack stack = trunk.removeItemNoUpdate(from);
            for (int to = 0; to < slots && !stack.isEmpty(); to++) {
                ItemStack there = trunk.getItem(to);
                if (there.isEmpty()) {
                    trunk.setItem(to, stack);
                    stack = ItemStack.EMPTY;
                } else if (ItemStack.isSameItemSameComponents(there, stack)) {
                    int moved = Math.min(stack.getCount(), there.getMaxStackSize() - there.getCount());
                    there.grow(moved);
                    stack.shrink(moved);
                }
            }
            if (!stack.isEmpty()) {
                spawnAtLocation(stack, 0.5F);
            }
        }
        // whoever had the trunk open would still see the old rows
        if (level() instanceof ServerLevel server) {
            for (ServerPlayer player : server.players()) {
                if (player.containerMenu instanceof ChestMenu menu && menu.getContainer() == trunk) {
                    player.closeContainer();
                }
            }
        }
    }

    public float health() {
        return entityData.get(HEALTH);
    }

    public int variant() {
        return Mth.clamp(entityData.get(VARIANT), 0, variants(kind).length - 1);
    }

    /** The looks of a kind, by number. The first is the one of a vehicle that carries none. */
    public static String[] variants(VehicleKind kind) {
        return switch (kind) {
            case ORNITHOPTER -> VARIANTS;
            case BUGGY -> Houses.BUGGIES;
            default -> PLAIN;
        };
    }

    public static int variantOf(VehicleKind kind, ItemStack stack) {
        CustomModelData data = stack.get(DataComponents.CUSTOM_MODEL_DATA);
        return data == null ? 0 : Mth.clamp(data.value(), 0, variants(kind).length - 1);
    }

    public void setInput(boolean forward, boolean back, boolean left, boolean right, boolean up, boolean down) {
        inputForward = forward;
        inputBack = back;
        inputLeft = left;
        inputRight = right;
        inputUp = up;
        inputDown = down;
    }

    /** True when there is no ground just below the hull. */
    public boolean isAirborne() {
        return !onSurface() && level().noCollision(this, getBoundingBox().move(0, -0.4, 0));
    }

    private boolean onSurface() {
        return onGround() || isInWater();
    }

    // ---- Entity basics ----

    @Override
    protected void defineSynchedData(SynchedEntityData.Builder builder) {
        builder.define(FUEL, 0);
        builder.define(HEALTH, 1.0F);
        builder.define(VARIANT, 0);
        builder.define(KITS, 0);
    }

    @Override
    protected void readAdditionalSaveData(CompoundTag tag) {
        // first: they set how much fuel and health fit
        loadKits(tag);
        setFuel(tag.getInt("Fuel"));
        if (tag.contains("Health")) {
            entityData.set(HEALTH, Mth.clamp(tag.getFloat("Health"), 1.0F, maxHealth()));
        }
        entityData.set(VARIANT, tag.getInt("Variant"));
        trunk.fromTag(tag.getList("Trunk", 10), registryAccess());
    }

    @Override
    protected void addAdditionalSaveData(CompoundTag tag) {
        tag.putInt("Fuel", fuel());
        tag.putFloat("Health", health());
        tag.putInt("Variant", variant());
        saveKits(tag);
        ListTag list = trunk.createTag(registryAccess());
        tag.put("Trunk", list);
    }

    public void loadFromItem(ItemStack stack) {
        CompoundTag tag = stack.getOrDefault(DataComponents.CUSTOM_DATA, CustomData.EMPTY).copyTag();
        loadKits(tag);
        setFuel(tag.getInt("Fuel"));
        if (tag.contains("Health")) {
            entityData.set(HEALTH, Mth.clamp(tag.getFloat("Health"), 1.0F, maxHealth()));
        }
        entityData.set(VARIANT, variantOf(kind, stack));
    }

    private void loadKits(CompoundTag tag) {
        List<Kit> kits = new ArrayList<>();
        ListTag list = tag.getList("Kits", Tag.TAG_STRING);
        for (int i = 0; i < list.size(); i++) {
            Kit kit = Kit.of(list.getString(i));
            if (kit != null && !kits.contains(kit) && KitRules.fits(kind.id, kit)) {
                kits.add(kit);
            }
        }
        fitted.clear();
        int mask = 0;
        for (Kit kit : kits) {
            fitted.add(kit);
            mask |= kit.bit();
        }
        entityData.set(KITS, mask);
        entityData.set(HEALTH, maxHealth());
    }

    private void saveKits(CompoundTag tag) {
        if (fitted.isEmpty()) {
            return;
        }
        ListTag list = new ListTag();
        fitted.forEach(kit -> list.add(StringTag.valueOf(kit.id)));
        tag.put("Kits", list);
    }

    private ItemStack toItem(float itemHealth) {
        ItemStack stack = new ItemStack(DuneVehicles.item(kind));
        CompoundTag tag = new CompoundTag();
        if (fuel() > 0) {
            tag.putInt("Fuel", fuel());
        }
        saveKits(tag);
        if (itemHealth < maxHealth()) {
            tag.putFloat("Health", itemHealth);
        }
        if (!tag.isEmpty()) {
            stack.set(DataComponents.CUSTOM_DATA, CustomData.of(tag));
        }
        if (variant() > 0) {
            stack.set(DataComponents.CUSTOM_MODEL_DATA, new CustomModelData(variant()));
        }
        return stack;
    }

    @Override
    public ItemStack getPickResult() {
        if (kind.story()) {
            return ItemStack.EMPTY;
        }
        ItemStack stack = new ItemStack(DuneVehicles.item(kind));
        if (variant() > 0) {
            stack.set(DataComponents.CUSTOM_MODEL_DATA, new CustomModelData(variant()));
        }
        return stack;
    }

    /** Gravity is applied by hand, which also keeps the server from kicking a flying driver. */
    @Override
    public boolean isNoGravity() {
        return true;
    }

    private boolean inDeepWater() {
        return getFluidHeight(FluidTags.WATER) > 0.4;
    }

    @Override
    public float maxUpStep() {
        return kind.flies() ? 0.6F : SledRules.stepHeight(kind.floats(), inDeepWater());
    }

    @Override
    public boolean isPickable() {
        return !isRemoved() && !kind.story();
    }

    @Override
    public boolean isPushable() {
        return !kind.story();
    }

    @Override
    public boolean canBeCollidedWith() {
        return false;
    }

    @Override
    public boolean causeFallDamage(float distance, float multiplier, DamageSource source) {
        return false;
    }

    @Override
    public AABB getBoundingBoxForCulling() {
        // From the middle of a turned craft to the tip of its tail, whatever way it points.
        return getBoundingBox().inflate(kind.hull() == null ? 3.0 : kind.hull().reach());
    }

    @Override
    protected MovementEmission getMovementEmission() {
        return MovementEmission.EVENTS;
    }

    // ---- Riding ----

    @Override
    public LivingEntity getControllingPassenger() {
        return getFirstPassenger() instanceof Player player ? player : null;
    }

    @Override
    protected boolean canAddPassenger(Entity passenger) {
        return getPassengers().size() < kind.seats.length;
    }

    @Override
    protected Vec3 getPassengerAttachmentPoint(Entity passenger, EntityDimensions dimensions, float scale) {
        int seat = Mth.clamp(getPassengers().indexOf(passenger), 0, kind.seats.length - 1);
        Vec3 offset = kind.seats[seat];
        // Seats are (right, up, forward); at yaw 0 forward is +Z and right is -X.
        return new Vec3(-offset.x, offset.y, offset.z).yRot(-getYRot() * Mth.DEG_TO_RAD);
    }

    @Override
    protected void positionRider(Entity passenger, Entity.MoveFunction move) {
        if (kind.floats() && hasPassenger(passenger)) {
            // Feet on the deck, whatever the riding height of the entity.
            Vec3 spot = position().add(getPassengerAttachmentPoint(passenger, getDimensions(getPose()), 1.0F));
            move.accept(passenger, spot.x, spot.y, spot.z);
        } else {
            super.positionRider(passenger, move);
        }
        if (hasPassenger(passenger) && level().isClientSide) {
            float turn = Mth.wrapDegrees(getYRot() - yRotO);
            passenger.setYRot(passenger.getYRot() + turn);
            passenger.setYHeadRot(passenger.getYHeadRot() + turn);
        }
        if (passenger instanceof LivingEntity living) {
            living.setYBodyRot(getYRot());
        }
    }

    @Override
    public Vec3 getDismountLocationForPassenger(LivingEntity passenger) {
        double side = kind.width / 2.0 + 0.55;
        double[][] spots = {{side, 0}, {-side, 0}, {0, -side - 0.4}, {0, side + 0.4}, {side, -side}, {-side, -side}};
        for (double[] spot : spots) {
            Vec3 offset = new Vec3(spot[0], 0, spot[1]).yRot(-getYRot() * Mth.DEG_TO_RAD);
            for (int dy = 1; dy >= -2; dy--) {
                BlockPos pos = BlockPos.containing(getX() + offset.x, getY() + dy, getZ() + offset.z);
                double floor = level().getBlockFloorHeight(pos);
                if (!DismountHelper.isBlockFloorValid(floor) || level().getFluidState(pos).is(FluidTags.LAVA)) {
                    continue;
                }
                Vec3 target = new Vec3(getX() + offset.x, pos.getY() + floor, getZ() + offset.z);
                for (Pose pose : passenger.getDismountPoses()) {
                    if (DismountHelper.canDismountTo(level(), target, passenger, pose)) {
                        passenger.setPose(pose);
                        return target;
                    }
                }
            }
        }
        return super.getDismountLocationForPassenger(passenger);
    }

    @Override
    public boolean shouldRiderSit() {
        return !kind.floats();
    }

    @Override
    protected void addPassenger(Entity passenger) {
        super.addPassenger(passenger);
        if (kind.floats() && !level().isClientSide && passenger instanceof Player
                && getFirstPassenger() == passenger) {
            boarding = SledRules.BOARDING_TICKS;
        }
    }

    /** A sled with soldiers aboard stays in its world: a portal would carry them away from the field. */
    @Override
    public boolean canUsePortal(boolean allowPassengers) {
        return !(kind.floats() && isVehicle()) && super.canUsePortal(allowPassengers);
    }

    /** Sets every passenger that is not a player back on the ground. Side, order and leader are untouched. */
    public void unloadCrew() {
        boarding = 0;
        for (Entity passenger : java.util.List.copyOf(getPassengers())) {
            if (!(passenger instanceof Player)) {
                passenger.stopRiding();
            }
        }
    }

    /** The soldiers who follow the pilot and stand close by step aboard. Looks only around the sled. */
    private void boardFollowers(ServerPlayer pilot) {
        for (Mob mob : level().getEntitiesOfClass(Mob.class, getBoundingBox().inflate(SledRules.REACH),
                m -> !m.isPassenger() && m.isAlive()
                        && "dune_creatures".equals(BuiltInRegistries.ENTITY_TYPE.getKey(m.getType()).getNamespace()))) {
            if (getPassengers().size() >= kind.seats.length) {
                return;
            }
            CompoundTag tag = mob.saveWithoutId(new CompoundTag());
            String leader = tag.hasUUID("DuneLeader") ? tag.getUUID("DuneLeader").toString() : "";
            if (SledRules.follows(tag.getString("DuneSide"), tag.getString("DuneOrder"), leader,
                    pilot.getUUID().toString())) {
                mob.startRiding(this);
            }
        }
    }

    @Override
    protected void removePassenger(Entity passenger) {
        boolean pilotLeaves = kind.floats() && passenger instanceof Player && getFirstPassenger() == passenger;
        super.removePassenger(passenger);
        if (pilotLeaves && !level().isClientSide) {
            unloadCrew();
        }
        passenger.resetFallDistance();
        if (!level().isClientSide && passenger instanceof LivingEntity living && living.isAlive()
                && level().noCollision(this, getBoundingBox().expandTowards(0, -4, 0))) {
            living.addEffect(new MobEffectInstance(MobEffects.SLOW_FALLING, 300, 0));
        }
    }

    @Override
    public InteractionResult interact(Player player, InteractionHand hand) {
        ItemStack stack = player.getItemInHand(hand);
        if (stack.getItem() instanceof KitItem item) {
            if (!level().isClientSide) {
                fit(player, stack, item.kit);
            }
            return InteractionResult.sidedSuccess(level().isClientSide);
        }
        if (player.isSecondaryUseActive() && stack.is(DuneVehicles.KIT_TOOL) && kitMask() != 0) {
            if (!level().isClientSide) {
                unfit(player);
            }
            return InteractionResult.sidedSuccess(level().isClientSide);
        }
        // the fuel table is server data: a client that joined a server falls through, and the server decides
        Fuels.Fuel source = Fuels.of(stack);
        if (source != null && fuel() < maxFuel() - 200) {
            if (!level().isClientSide) {
                if (!source.accepts(kind.fuelClass())) {
                    player.displayClientMessage(Component.translatable("message.dune_vehicles.refined_only"), true);
                    return InteractionResult.CONSUME;
                }
                setFuel(fuel() + source.units());
                stack.consume(1, player);
                source.giveBack(player, 1);
                sound(SoundEvents.BOTTLE_FILL);
                player.displayClientMessage(Component.translatable("message.dune_vehicles.fuel",
                        fuel() * 100 / maxFuel()), true);
            }
            return InteractionResult.sidedSuccess(level().isClientSide);
        }
        if (stack.is(DuneVehicles.REPAIR) && health() < maxHealth()) {
            if (!level().isClientSide) {
                entityData.set(HEALTH, Math.min(maxHealth(), health() + maxHealth() * 0.25F));
                stack.consume(1, player);
                sound(SoundEvents.IRON_GOLEM_REPAIR);
            }
            return InteractionResult.sidedSuccess(level().isClientSide);
        }
        if (kind.flies() && stack.getItem() instanceof DyeItem dye) {
            int variant = variantFor(dye.getDyeColor());
            if (variant >= 0 && variant != variant()) {
                if (!level().isClientSide) {
                    entityData.set(VARIANT, variant);
                    stack.consume(1, player);
                    sound(SoundEvents.DYE_USE);
                }
                return InteractionResult.sidedSuccess(level().isClientSide);
            }
        }
        if (player.isSecondaryUseActive()) {
            // The groundcar has a small boot, the buggy and the scarab a trunk; the bag of a kit adds a row.
            int rows = KitRules.trunkSlots(kind.id, kitMask()) / 9;
            if (rows == 0) {
                return InteractionResult.PASS;
            }
            if (!level().isClientSide) {
                MenuType<ChestMenu> menu = rows == 1 ? MenuType.GENERIC_9x1
                        : rows == 2 ? MenuType.GENERIC_9x2 : MenuType.GENERIC_9x3;
                player.openMenu(new SimpleMenuProvider(
                        (id, inventory, p) -> new ChestMenu(menu, id, inventory, trunk, rows),
                        getDisplayName()));
            }
            return InteractionResult.sidedSuccess(level().isClientSide);
        }
        if (level().isClientSide) {
            return InteractionResult.SUCCESS;
        }
        return player.startRiding(this) ? InteractionResult.CONSUME : InteractionResult.PASS;
    }

    private void fit(Player player, ItemStack stack, Kit kit) {
        VehicleKits.Result result = VehicleKits.install(this, kit);
        String name = "item.dune_vehicles.kit_" + kit.id;
        if (result == VehicleKits.Result.FITTED) {
            stack.consume(1, player);
            sound(SoundEvents.SMITHING_TABLE_USE);
        }
        player.displayClientMessage(Component.translatable(
                "message.dune_vehicles.kit_" + result.name().toLowerCase(Locale.ROOT), Component.translatable(name)), true);
    }

    /** Takes off the last kit that can come off. */
    private void unfit(Player player) {
        List<Kit> kits = kits();
        for (int i = kits.size() - 1; i >= 0; i--) {
            ItemStack back = VehicleKits.remove(this, kits.get(i));
            if (back.isEmpty()) {
                continue;
            }
            Component name = back.getHoverName();
            if (!player.getInventory().add(back)) {
                player.drop(back, false);
            }
            sound(SoundEvents.SMITHING_TABLE_USE);
            player.displayClientMessage(Component.translatable("message.dune_vehicles.kit_off", name), true);
            return;
        }
        player.displayClientMessage(Component.translatable(isInvulnerable()
                ? "message.dune_vehicles.kit_loaned" : "message.dune_vehicles.kit_tank_full"), true);
    }

    private static int variantFor(DyeColor color) {
        return switch (color) {
            case WHITE, LIGHT_GRAY -> 0;
            case BLACK, RED -> 1;
            case GREEN, LIME -> 2;
            case ORANGE, BROWN -> 3;
            default -> -1;
        };
    }

    private void sound(SoundEvent event) {
        level().playSound(null, getX(), getY(), getZ(), event, getSoundSource(), 0.8F, 1.0F);
    }

    // ---- Damage ----

    @Override
    public boolean hurt(DamageSource source, float amount) {
        // The story prop takes no hit at all, not even from a creative player.
        if (kind.story() || isInvulnerableTo(source)) {
            return false;
        }
        if (level().isClientSide || isRemoved()) {
            return true;
        }
        Entity attacker = source.getEntity();
        if (attacker != null && hasPassenger(attacker)) {
            return false;
        }
        markHurt();
        amount = KitRules.damage(amount, kitMask());
        if (attacker instanceof Player player && source.getDirectEntity() == player) {
            if (player.getAbilities().instabuild) {
                spill();
                discard();
                return true;
            }
            // Sneak + hit with an empty hand packs up a parked vehicle without harming it.
            if (player.isShiftKeyDown() && player.getMainHandItem().isEmpty() && getPassengers().isEmpty()) {
                destroy(health());
                return true;
            }
        }
        float left = health() - amount;
        sound(SoundEvents.IRON_GOLEM_HURT);
        if (left <= 0) {
            destroy(maxHealth() * 0.25F);
        } else {
            entityData.set(HEALTH, left);
        }
        return true;
    }

    private void destroy(float itemHealth) {
        ItemStack stack = toItem(itemHealth);
        ejectPassengers();
        spill();
        spawnAtLocation(stack, 0.5F);
        discard();
    }

    private void spill() {
        Containers.dropContents(level(), this, trunk);
        trunk.clearContent();
    }

    // ---- Movement ----

    @Override
    public void lerpTo(double x, double y, double z, float yRot, float xRot, int steps) {
        lerpX = x;
        lerpY = y;
        lerpZ = z;
        lerpYRot = yRot;
        lerpXRot = xRot;
        lerpSteps = 3;
    }

    @Override
    public double lerpTargetX() {
        return lerpSteps > 0 ? lerpX : getX();
    }

    @Override
    public double lerpTargetY() {
        return lerpSteps > 0 ? lerpY : getY();
    }

    @Override
    public double lerpTargetZ() {
        return lerpSteps > 0 ? lerpZ : getZ();
    }

    @Override
    public float lerpTargetYRot() {
        return lerpSteps > 0 ? (float) lerpYRot : getYRot();
    }

    @Override
    public void tick() {
        super.tick();
        if (kind.story()) {
            // It hangs where the script put it: no fall, no drift, no physics.
            if (lerpSteps > 0) {
                lerpPositionAndRotationStep(lerpSteps, lerpX, lerpY, lerpZ, lerpYRot, lerpXRot);
                lerpSteps--;
            }
            setDeltaMovement(Vec3.ZERO);
            return;
        }
        if (isControlledByLocalInstance()) {
            lerpSteps = 0;
            syncPacketPositionCodec(getX(), getY(), getZ());
            simulate();
        } else {
            if (lerpSteps > 0) {
                lerpPositionAndRotationStep(lerpSteps, lerpX, lerpY, lerpZ, lerpYRot, lerpXRot);
                lerpSteps--;
            }
            setDeltaMovement(Vec3.ZERO);
            speed = 0;
        }
        checkInsideBlocks();
        if (level().isClientSide) {
            animate();
        } else {
            serverTick();
        }
    }

    private void simulate() {
        LivingEntity driver = getControllingPassenger();
        boolean piloted = driver instanceof Player;
        boolean powered = piloted && (fuel() > 0 || ((Player) driver).getAbilities().instabuild);
        boolean airborne = isAirborne();
        boolean inWater = inDeepWater();

        if (piloted && (!airborne || kind.flies())) {
            float turn = (inputRight ? 1 : 0) - (inputLeft ? 1 : 0);
            if (!kind.flies() && speed < -0.01F) {
                turn = -turn;
            }
            turnBy(turn * kind.turnRate);
        }

        float max = topSpeed(airborne);
        if (inWater && !kind.floats()) {
            max *= 0.25F;
        }
        if (climbing > 0) {
            climbing--;
            max = SledRules.topSpeed(max, true);
            speed = Math.min(speed, max);
        }
        float target = 0;
        if (powered && inputForward) {
            target = max;
        } else if (powered && inputBack) {
            target = -Math.min(max, kind.slowSpeed) * 0.5F;
        }
        if (kind.glides()) {
            // It hangs over sand, rock and fords, never over deep water. A craft that is in it already may leave:
            // the van took the place of cars that were sometimes parked in a lake.
            boolean here = kind != VehicleKind.SUSPENSOR_SCARAB && deepWaterAt(position());
            if (target != 0 && DriftRules.stopsAt(deepWaterAhead(Math.signum(target)), here)) {
                target = ScarabRules.throttle(target, true);
                speed = 0;
            }
        }
        float rate;
        if (kind.flies()) {
            rate = inputBack && speed > 0 ? 0.035F : 0.018F;
        } else if (airborne) {
            rate = 0.004F;
        } else if (inputBack && speed > 0 || inputForward && speed < 0) {
            rate = 0.05F;
        } else {
            rate = target == 0 ? 0.02F : 0.025F;
        }
        speed = Mth.approach(speed, target, rate);

        double vy = getDeltaMovement().y;
        if (kind.flies() && powered && inputUp) {
            vy = getY() < level().getMaxBuildHeight() + 16 ? approach(vy, 0.35, 0.04) : 0;
        } else if (kind.flies() && powered && airborne) {
            vy = approach(vy, inputDown ? -0.35 : 0.0, 0.04);
        } else if (kind.flies() && airborne) {
            vy = approach(vy, -0.18, 0.03);
        } else if (inWater) {
            vy = Math.min(vy + 0.05, 0.08);
        } else {
            vy = onGround() ? -0.08 : Math.max(vy - 0.06, -1.2);
        }

        Vec3 forward = Vec3.directionFromRotation(0, getYRot());
        setDeltaMovement(forward.x * speed, vy, forward.z * speed);
        double beforeX = getX();
        double beforeZ = getZ();
        double beforeY = getY();
        if (SledRules.stepsFromWater(kind.floats(), inWater)) {
            // The game only climbs a step from the ground: water has to count as ground to reach a bank.
            setOnGround(true);
        }
        move(MoverType.SELF, getDeltaMovement());
        if (kind.floats() && SledRules.climbs(getY() - beforeY, inWater)) {
            climbing = SledRules.CLIMB_TICKS;
        }
        if (horizontalCollision) {
            double moved = Math.sqrt(Mth.square(getX() - beforeX) + Mth.square(getZ() - beforeZ));
            speed = (float) Math.min(Math.abs(speed), moved + 0.05) * Math.signum(speed);
        }
    }

    /** Is there deep water just beyond the nose (way 1) or the tail (way -1)? */
    private boolean deepWaterAhead(float way) {
        return deepWaterAt(position().add(Vec3.directionFromRotation(0, getYRot()).scale(way * (kind.width / 2.0 + 0.8))));
    }

    private boolean deepWaterAt(Vec3 where) {
        BlockPos pos = BlockPos.containing(where.x, getY() + 0.1, where.z);
        return ScarabRules.deep(isWater(pos), isWater(pos.below()), isWater(pos.below(2)));
    }

    private boolean isWater(BlockPos pos) {
        return level().getFluidState(pos).is(FluidTags.WATER);
    }

    // ---- The nose and the tail of a long craft ----

    /**
     * Turns the craft, less if its tail would sweep into a wall.
     * Only the side that steers comes here: the others copy the heading they are sent.
     */
    public void turnBy(float degrees) {
        HullRules.Hull hull = kind.hull();
        if (hull != null && degrees != 0) {
            degrees = HullRules.turn(hull, pose(), degrees, blocksAround(hull, 0.1));
        }
        setYRot(getYRot() + degrees);
    }

    @Override
    public void move(MoverType type, Vec3 by) {
        HullRules.Hull hull = kind.hull();
        // A driver's move reaches the server as PLAYER, already cut by the client: cutting it twice would pull them back.
        if (hull == null || type != MoverType.SELF || Math.abs(by.x) + Math.abs(by.z) < 1.0E-5) {
            super.move(type, by);
            return;
        }
        double[] free = HullRules.clip(hull, pose(), by.x, by.z, blocksAround(hull, by.horizontalDistance()));
        HullRules.Pose from = pose();
        super.move(type, new Vec3(free[0], by.y, free[1]));
        // The box may have cut the move to one axis, and that other path was not the one the hull agreed to.
        double dx = getX() - from.x(), dz = getZ() - from.z();
        if ((Math.abs(dx - free[0]) > 1.0E-5 || Math.abs(dz - free[1]) > 1.0E-5) && !HullRules.allows(hull, from,
                new HullRules.Pose(getX(), from.y(), getZ(), from.yaw()), blocksAround(hull, by.horizontalDistance()))) {
            setPos(from.x(), getY(), from.z());
        }
        horizontalCollision |= free[0] != by.x || free[1] != by.z;
    }

    /** False when the nose or the tail stands in a wall: an item is not laid there. */
    public boolean hullFits() {
        HullRules.Hull hull = kind.hull();
        return hull == null || HullRules.inside(hull, pose(), blocksAround(hull, 0), true) < 0.05;
    }

    private HullRules.Pose pose() {
        return new HullRules.Pose(getX(), getY(), getZ(), getYRot());
    }

    /** Solid blocks the hull may meet. Sand does not count: a dune is a slope, and the tail would hang on each of its steps. */
    private List<double[]> blocksAround(HullRules.Hull hull, double margin) {
        List<double[]> out = new ArrayList<>();
        double far = hull.reach() + margin;
        BlockPos from = BlockPos.containing(getX() - far, getY(), getZ() - far);
        BlockPos to = BlockPos.containing(getX() + far, getY() + hull.high(), getZ() + far);
        if (!level().hasChunksAt(from, to)) {
            return out;
        }
        CollisionContext context = CollisionContext.of(this);
        for (BlockPos pos : BlockPos.betweenClosed(from, to)) {
            BlockState state = level().getBlockState(pos);
            if (state.isAir() || state.is(DuneVehicles.SAND)) {
                continue;
            }
            for (AABB box : state.getCollisionShape(level(), pos, context).toAabbs()) {
                out.add(new double[] {pos.getX() + box.minX, pos.getY() + box.minY, pos.getZ() + box.minZ,
                        pos.getX() + box.maxX, pos.getY() + box.maxY, pos.getZ() + box.maxZ});
            }
        }
        return out;
    }

    private static double approach(double value, double target, double step) {
        return value < target ? Math.min(value + step, target) : Math.max(value - step, target);
    }

    private float topSpeed(boolean airborne) {
        return KitRules.speed(baseSpeed(airborne), kitMask());
    }

    private float baseSpeed(boolean airborne) {
        if (kind.flies()) {
            return airborne ? kind.speed : kind.slowSpeed;
        }
        return onSand() ? kind.speed : kind.slowSpeed;
    }

    private boolean onSand() {
        return standsOn(DuneVehicles.SAND);
    }

    private boolean standsOn(TagKey<Block> tag) {
        BlockPos below = BlockPos.containing(getX(), getY() - 0.2, getZ());
        return level().getBlockState(below).is(tag) || level().getBlockState(blockPosition()).is(tag);
    }

    private void serverTick() {
        Vec3 last = lastServerPos == null ? position() : lastServerPos;
        lastServerPos = position();
        // The driving client owns the position, so clear the fall distance riders would otherwise build up.
        for (Entity passenger : getPassengers()) {
            passenger.resetFallDistance();
        }
        if (!(getControllingPassenger() instanceof ServerPlayer driver)) {
            rolling = 0;
            // Safety net: no soldier stays on a sled that has no pilot (a saved or half loaded one).
            if (kind.floats() && isVehicle()) {
                unloadCrew();
            }
            return;
        }
        if (kind.floats() && (!driver.isAlive() || driver.level() != level())) {
            unloadCrew();
            return;
        }
        if (boarding > 0 && --boarding % SledRules.BOARDING_EVERY == 0) {
            boardFollowers(driver);
        }
        double dx = getX() - last.x;
        double dz = getZ() - last.z;
        boolean moving = dx * dx + dz * dz > 0.0025 || Math.abs(getY() - last.y) > 0.05;
        boolean flying = kind.flies() && isAirborneServer();
        rolling = moving ? STILL_AFTER : Math.max(0, rolling - 1);
        if (driver.getAbilities().instabuild) {
            return;
        }
        if (rolling > 0 && !kind.flies() && level() instanceof ServerLevel server && standsOn(DuneVehicles.HEARD_SAND)) {
            WormHook.drive(server, driver, KitRules.wormSign(kind.wormSign, kitMask()));
        }
        if (!(moving || flying)) {
            return;
        }
        if (fuel() > 0) {
            // The van burns like the car whose tanks it inherits; the other gliding craft are greedier.
            setFuel(fuel() - (kind.glides() && kind != VehicleKind.GROUNDCAR ? ScarabRules.burn(tickCount)
                        : KitRules.burn(tickCount, flying ? 2 : 1, kitMask())));
            if (fuel() == 0) {
                driver.displayClientMessage(Component.translatable("hud.dune_vehicles.no_fuel"), true);
            }
        }
    }

    private boolean isAirborneServer() {
        return !isInWater() && level().noCollision(this, getBoundingBox().move(0, -0.4, 0));
    }

    private void animate() {
        wheelAngleO = wheelAngle;
        flapPhaseO = flapPhase;
        steerO = steer;
        double dx = getX() - xo;
        double dz = getZ() - zo;
        if (kind.wheelRadius > 0) {
            Vec3 forward = Vec3.directionFromRotation(0, getYRot());
            double travelled = dx * forward.x + dz * forward.z;
            wheelAngle += (float) (travelled / (kind.wheelRadius / 16.0));
            // read from the turn itself: every client sees it, not only the driver's
            float turn = Mth.clamp(Mth.wrapDegrees(getYRot() - yRotO) / kind.turnRate, -1, 1);
            steer += ((travelled < -0.01 ? -turn : turn) * MAX_STEER - steer) * 0.35F;
        }
        if (kind == VehicleKind.SUSPENSOR_SPOTTER) {
            stanceO = stance;
            spinO = spin;
            boolean moves = dx * dx + dz * dz > 0.0004 || Math.abs(getY() - yo) > 0.02;
            still = moves ? 0 : still + 1;
            // The first ticks after a loading show it as it stands, not folding its legs down in front of the player.
            stance = tickCount < 3 ? 1 : DriftRules.stance(stance, still);
            spinRate = DriftRules.spin(spinRate, getControllingPassenger() != null && fuel() > 0,
                    kmh() / 72.0F / kind.speed);
            spin += spinRate;
        }
        if (isFlapping()) {
            flapPhase += 1.1F;
        }
    }

    /** Wings beat while a driver holds the craft in the air. */
    public boolean isFlapping() {
        return kind.flies() && getControllingPassenger() != null && level().noCollision(this, getBoundingBox().move(0, -0.4, 0))
                && !isInWater();
    }

    /** Horizontal speed of the last tick in km/h. */
    public float kmh() {
        double dx = getX() - xo;
        double dz = getZ() - zo;
        return (float) Math.sqrt(dx * dx + dz * dz) * 72.0F;
    }
}
