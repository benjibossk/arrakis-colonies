package fr.dune.defenses;

import com.simibubi.create.content.kinetics.base.KineticBlockEntity;
import dev.ryanhcode.sable.Sable;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.WeakHashMap;
import net.minecraft.ChatFormatting;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.HolderLookup;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.core.registries.Registries;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.ListTag;
import net.minecraft.nbt.NbtUtils;
import net.minecraft.nbt.Tag;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.Container;
import net.minecraft.world.Containers;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.entity.BlockEntityType;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;
import net.minecraft.world.phys.shapes.CollisionContext;

/** Checks the plan, keeps the head blocks aside, moves the head, chooses targets and fires. */
public final class TurretControlBlockEntity extends KineticBlockEntity {
    private static final int QUIET = Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE | Block.UPDATE_SUPPRESS_DROPS;
    private static final int THINK = 20;
    private static final int GHOST_TIME = 6000;
    /** From the control block: the roof is at +9, the head rises nine blocks above it. */
    private static final int ROOF = 9;
    private static final BlockPos[] BARRELS = {new BlockPos(-2, -1, 0), new BlockPos(2, -1, 0)};
    private static final Map<Level, Set<TurretControlBlockEntity>> LOADED = new WeakHashMap<>();

    /** A block kept aside, with what it contained. */
    private record Kept(BlockPos offset, BlockState state, CompoundTag data) {
    }

    private int house;
    private List<Kept> kept = List.of();
    private Set<BlockPos> lost;
    private boolean busy;
    private boolean carried;
    private boolean verified;
    private boolean releasing;
    private boolean onShip;

    private boolean raise;
    private boolean covered;
    private float progress;
    private float yaw;
    private float tilt;
    private int ammo;
    private long lastNeeded;
    private long lastShot;
    private int shots;
    private long ghostUntil;

    private Entity target;
    private UUID ship;
    private int targetId = -1;
    private Vec3 shipAt;

    // client only, for the frames between two ticks
    private float lastProgress;
    private int rise = 60; // from the config of the server
    private float lastYaw;
    private float lastTilt;

    public TurretControlBlockEntity(BlockEntityType<?> type, BlockPos pos, BlockState state) {
        super(type, pos, state);
    }

    // ------------------------------------------------------------------ loaded turrets

    @Override
    public void onLoad() {
        super.onLoad();
        if (level != null && !level.isClientSide) {
            LOADED.computeIfAbsent(level, key -> new HashSet<>()).add(this);
            onShip = Sable.HELPER.getContaining(level, worldPosition) != null;
        }
    }

    /** Called by Create when the block goes and when its chunk does. */
    @Override
    public void invalidate() {
        super.invalidate();
        forget();
    }

    private void forget() {
        Set<TurretControlBlockEntity> here = level == null ? null : LOADED.get(level);
        if (here != null) {
            here.remove(this);
        }
    }

    /** The assembled turret one of whose parts stands at pos. */
    static TurretControlBlockEntity holding(Level level, BlockPos pos) {
        for (TurretControlBlockEntity turret : LOADED.getOrDefault(level, Collections.emptySet())) {
            BlockPos at = pos.subtract(turret.worldPosition);
            if (Math.abs(at.getX()) <= 2 && Math.abs(at.getZ()) <= 2 && at.getY() > 0 && at.getY() <= ROOF
                    && !turret.isRemoved() && turret.keeps(at)) {
                return turret;
            }
        }
        return null;
    }

    private boolean keeps(BlockPos offset) {
        for (Kept one : kept) {
            if (one.offset.equals(offset)) {
                return true;
            }
        }
        return false;
    }

    // ------------------------------------------------------------------ plan and clicks

    private static final int WALLED_TICKS = 20;
    private long walledUntil;
    private boolean walled;

    public boolean assembled() {
        return getBlockState().getValue(TurretControlBlock.ASSEMBLED);
    }

    public Direction facing() {
        return getBlockState().getValue(TurretControlBlock.FACING);
    }

    public int house() {
        return house;
    }

    public TurretPlan plan() {
        return TurretPlan.of(house, facing());
    }

    private static String houseKey(int house) {
        return "house.dune_defenses." + TurretPlan.HOUSES.get(house);
    }

    void clicked(Player player, boolean sneaking) {
        if (assembled()) {
            if (sneaking) {
                askRelease(player);
            } else {
                player.displayClientMessage(status(), true);
            }
        } else if (sneaking) {
            house = (house + 1) % TurretPlan.HOUSES.size();
            showPlan();
            player.displayClientMessage(Component.translatable("message.dune_defenses.plan",
                    Component.translatable(houseKey(house))), true);
        } else {
            tryAssemble(player);
        }
    }

    private void showPlan() {
        ghostUntil = level.getGameTime() + GHOST_TIME;
        sendData();
        setChanged();
    }

    private void tryAssemble(Player player) {
        TurretPlan.Gap gap = plan().check(level::getBlockState, worldPosition);
        for (int other = 0; gap != null && other < TurretPlan.HOUSES.size(); other++) {
            if (TurretPlan.of(other, facing()).check(level::getBlockState, worldPosition) == null) {
                house = other;
                gap = null;
            }
        }
        if (gap != null) {
            showPlan();
            BlockPos at = worldPosition.offset(gap.first().offset());
            MutableComponent wanted = gap.first().state().getBlock().getName().withStyle(ChatFormatting.GOLD);
            boolean turned = gap.found().is(gap.first().state().getBlock());
            String key = gap.found().isAir() ? "missing" : turned ? "turned" : "wrong";
            player.displayClientMessage(Component.translatable("message.dune_defenses." + key, wanted,
                    at.getX(), at.getY(), at.getZ(), gap.first().layer() + 1,
                    gap.found().getBlock().getName()), false);
            player.displayClientMessage(Component.translatable("message.dune_defenses.left", gap.count(),
                    Component.translatable(houseKey(house))), true);
            return;
        }
        BlockPos block = blockAbove();
        if (block != null) {
            player.displayClientMessage(Component.translatable("message.dune_defenses.covered",
                    block.getX(), block.getY(), block.getZ()), false);
            return;
        }
        assemble();
        player.displayClientMessage(Component.translatable("message.dune_defenses.assembled",
                Component.translatable(houseKey(house))), true);
    }

    /** The first solid block where the head has to rise. */
    private BlockPos blockAbove() {
        for (BlockPos pos : BlockPos.betweenClosed(worldPosition.offset(-2, ROOF + 1, -2), worldPosition.offset(2, 2 * ROOF, 2))) {
            if (!level.getBlockState(pos).getCollisionShape(level, pos).isEmpty()) {
                return pos.immutable();
            }
        }
        return null;
    }

    private MutableComponent status() {
        String key = onShip ? "on_ship" : !powered() ? "slow" : covered ? "blocked" : ammo() == 0 ? "empty"
                : target != null || ship != null ? "firing" : "ready";
        return Component.translatable("message.dune_defenses.status", Component.translatable(houseKey(house)),
                Component.translatable("status.dune_defenses." + key, DefenseConfig.MIN_SPEED.get()), ammo());
    }

    // ------------------------------------------------------------------ blocks kept aside

    private void assemble() {
        List<Kept> taken = new ArrayList<>();
        for (TurretPlan.Cell cell : plan().cells) {
            if (cell.kept()) {
                BlockPos pos = worldPosition.offset(cell.offset());
                BlockEntity entity = level.getBlockEntity(pos);
                taken.add(new Kept(cell.offset(), level.getBlockState(pos),
                        entity == null ? null : still(entity.saveWithFullMetadata(level.registryAccess()))));
            }
        }
        busy = true;
        kept = taken;
        for (Kept one : taken) {
            BlockPos pos = worldPosition.offset(one.offset);
            if (one.data != null) {
                level.removeBlockEntity(pos); // its content is in our hands: nothing spills
            }
            level.setBlock(pos, DuneDefenses.PART.get().defaultBlockState()
                    .setValue(TurretPartBlock.HATCH, one.offset.getY() == ROOF), QUIET);
        }
        busy = false;
        verified = true;
        lost = null;
        releasing = raise = covered = false;
        progress = yaw = tilt = 0;
        ghostUntil = 0;
        level.setBlock(worldPosition, getBlockState().setValue(TurretControlBlock.ASSEMBLED, true), Block.UPDATE_ALL);
        setChanged();
        sendData();
        sound(SoundEvents.IRON_TRAPDOOR_CLOSE, 0.6f);
    }

    /** A gear comes back at rest: its old rotation network is gone. */
    private static CompoundTag still(CompoundTag data) {
        for (String key : List.of("Speed", "Source", "Network", "Sequence")) {
            data.remove(key);
        }
        return data;
    }

    private void askRelease(Player player) {
        if (progress > 0 && powered()) {
            releasing = true;
            raise = false;
            aimAt(null, null);
            sendData();
            player.displayClientMessage(Component.translatable("message.dune_defenses.stowing"), true);
        } else {
            release((ServerLevel) level, true);
            player.displayClientMessage(Component.translatable("message.dune_defenses.released"), true);
        }
    }

    /** Gives every kept block back. Cleared first, so that nothing can be given twice. */
    private void release(ServerLevel world, boolean controlStays) {
        List<Kept> back = kept;
        Set<BlockPos> holes = lost == null ? Set.of() : lost;
        busy = true;
        kept = List.of();
        lost = null;
        for (Kept one : back) {
            BlockPos pos = worldPosition.offset(one.offset);
            BlockState now = world.getBlockState(pos);
            boolean free = now.is(DuneDefenses.PART.get()) || now.canBeReplaced();
            switch (holes.contains(one.offset) ? TurretRules.Restore.DROP
                    : TurretRules.restore(free, now.is(one.state.getBlock()))) {
                case PLACE -> {
                    world.setBlock(pos, one.state, QUIET);
                    BlockEntity entity = one.data == null ? null : world.getBlockEntity(pos);
                    if (entity != null) {
                        entity.loadWithComponents(one.data, world.registryAccess());
                        entity.setChanged();
                        world.sendBlockUpdated(pos, one.state, one.state, Block.UPDATE_CLIENTS);
                    }
                }
                case DROP -> drop(world, pos, one);
                case FORGET -> {
                }
            }
        }
        busy = false;
        aimAt(null, null);
        releasing = raise = covered = false;
        progress = yaw = tilt = 0;
        if (controlStays) {
            world.setBlock(worldPosition, getBlockState().setValue(TurretControlBlock.ASSEMBLED, false), Block.UPDATE_ALL);
            setChanged();
            sendData();
        }
        sound(SoundEvents.IRON_TRAPDOOR_OPEN, 0.6f);
    }

    private static void drop(ServerLevel world, BlockPos pos, Kept one) {
        BlockEntity entity = one.data == null ? null
                : BlockEntity.loadStatic(pos, one.state, one.data, world.registryAccess());
        for (ItemStack stack : Block.getDrops(one.state, world, pos, entity)) {
            Block.popResource(world, pos, stack);
        }
        if (entity instanceof Container box) {
            Containers.dropContents(world, pos, box);
        }
    }

    void partLost(BlockPos pos) {
        if (!busy) {
            lost = lost == null ? new HashSet<>() : lost;
            lost.add(pos.subtract(worldPosition));
        }
    }

    void controlLost(ServerLevel world) {
        if (!carried && !kept.isEmpty()) {
            release(world, false);
        }
    }

    void carriedAway() {
        carried = true;
    }

    /** After a load: the parts must still be there. */
    private void verify() {
        if (!level.hasChunksAt(worldPosition.offset(-2, 0, -2), worldPosition.offset(2, 0, 2))) {
            return;
        }
        verified = true;
        boolean whole = !kept.isEmpty();
        for (Kept one : kept) {
            whole &= level.getBlockState(worldPosition.offset(one.offset)).is(DuneDefenses.PART.get());
        }
        if (!whole) {
            release((ServerLevel) level, true);
        }
    }

    // ------------------------------------------------------------------ life

    private boolean powered() {
        return Math.abs(getSpeed()) >= DefenseConfig.MIN_SPEED.get() && !isOverStressed();
    }

    @Override
    public void tick() {
        super.tick();
        if (!assembled()) {
            return;
        }
        if (level.isClientSide) {
            move();
            return;
        }
        if (lost != null) {
            release((ServerLevel) level, true);
            return;
        }
        boolean think = (level.getGameTime() + worldPosition.hashCode()) % THINK == 0;
        if (!verified) {
            if (think || progress > 0) {
                verify();
            }
            return;
        }
        if (think) {
            think((ServerLevel) level);
        }
        if (raise || progress > 0) {
            float before = progress;
            move();
            if (progress != before) {
                moved(before);
            }
            if (releasing && progress == 0) {
                release((ServerLevel) level, true);
                return;
            }
            if (progress == TurretRules.OUT && powered()) {
                fire((ServerLevel) level);
            }
        }
    }

    /** The same on both sides, so that the movement costs no packet. */
    private void move() {
        lastProgress = progress;
        lastYaw = yaw;
        lastTilt = tilt;
        boolean powered = powered();
        if (powered) {
            Vec3 at = progress == TurretRules.OUT && raise ? targetAt() : null;
            if (at != null) {
                Vec3 to = at.subtract(pivot());
                yaw = TurretRules.turn(yaw, TurretRules.yawTo(to.x, to.z, TurretPlan.quarters(facing())));
                tilt = TurretRules.turn(tilt, TurretRules.tiltTo(to.x, to.y, to.z));
            } else if (!raise) {
                yaw = TurretRules.turn(yaw, 0);
                tilt = TurretRules.turn(tilt, 0);
            }
        }
        progress = TurretRules.next(progress, raise, powered, TurretRules.home(yaw, tilt),
                level.isClientSide ? rise : DefenseConfig.RISE.get());
    }

    private void moved(float before) {
        if (TurretRules.leaves(before, progress, 0)) {
            sound(SoundEvents.IRON_TRAPDOOR_OPEN, 0.5f);
        } else if (TurretRules.leaves(before, progress, TurretRules.DOORS)) {
            sound(SoundEvents.PISTON_EXTEND, 0.5f);
        } else if (TurretRules.leaves(before, progress, TurretRules.RISEN)) {
            sound(raise ? SoundEvents.IRON_TRAPDOOR_OPEN : SoundEvents.PISTON_CONTRACT, 0.7f);
        }
        if (progress == 0 || progress == TurretRules.OUT) {
            if (progress == 0) {
                sound(SoundEvents.IRON_TRAPDOOR_CLOSE, 0.5f);
            }
            setChanged();
            sendData();
        }
    }

    private void sound(SoundEvent sound, float pitch) {
        level.playSound(null, worldPosition.above(ROOF), sound, SoundSource.BLOCKS, 1, pitch);
    }

    /** Once a second: target, signal, missiles left. */
    private void think(ServerLevel world) {
        long now = world.getGameTime();
        boolean signal = world.hasNeighborSignal(worldPosition);
        int count = raise || progress > 0 ? ammo() : ammo;
        boolean able = !onShip && !releasing && powered();
        if (able && hasFoes(world)) {
            count = ammo();
            search(world, count > 0);
        } else {
            aimAt(null, null);
        }
        boolean needed = able && (signal || target != null || ship != null);
        if (needed) {
            lastNeeded = now;
        }
        boolean up = !releasing && (needed || raise && now - lastNeeded < DefenseConfig.HOLD.get());
        if (up && !raise) {
            covered = blockAbove() != null;
            up = !covered;
        }
        if (up != raise || count != ammo) {
            raise = up;
            ammo = count;
            setChanged();
            sendData();
        } else if (ship != null) {
            sendData(); // the clients do not know which ship is meant: once a second they get its place
        }
    }

    private static boolean hasFoes(ServerLevel world) {
        return !AirFoes.of(world).foes().isEmpty() || !EnemyShips.of(world).ships().isEmpty();
    }

    private void search(ServerLevel world, boolean armed) {
        Entity nearest = null;
        UUID nearestShip = null;
        Vec3 from = pivot();
        double best = Double.MAX_VALUE;
        if (armed) {
            for (Entity foe : AirFoes.of(world).foes()) {
                double distance = foe.distanceToSqr(from) - (foe == target ? 64 : 0);
                if (distance < best && reaches(AirFoes.centre(foe)) && foe.isAlive() && !foe.onGround()
                        && AirFoes.isFoe(foe) && sees(world, AirFoes.centre(foe), foe.getBoundingBox())) {
                    best = distance;
                    nearest = foe;
                }
            }
            EnemyShips ships = EnemyShips.of(world);
            for (UUID id : ships.ships()) {
                AABB box = ships.target(world, id);
                if (box != null && box.getCenter().distanceToSqr(from) < best && reaches(box.getCenter())
                        && sees(world, box.getCenter(), box)) {
                    best = box.getCenter().distanceToSqr(from);
                    nearest = null;
                    nearestShip = id;
                }
            }
        }
        aimAt(nearest, nearestShip);
    }

    private void aimAt(Entity foe, UUID enemyShip) {
        boolean change = target != foe || (ship == null ? enemyShip != null : !ship.equals(enemyShip));
        target = foe;
        ship = enemyShip;
        targetId = foe == null ? -1 : foe.getId();
        if (change && level != null && !level.isClientSide && assembled()) {
            sendData();
        }
    }

    private boolean reaches(Vec3 at) {
        Vec3 to = at.subtract(pivot());
        return TurretRules.inReach(to.x, to.y, to.z, DefenseConfig.RANGE.get());
    }

    private boolean sees(ServerLevel world, Vec3 at, AABB box) {
        BlockHitResult hit = world.clip(new ClipContext(pivot(), at, ClipContext.Block.COLLIDER,
                ClipContext.Fluid.NONE, CollisionContext.empty()));
        return hit.getType() == HitResult.Type.MISS || box.inflate(1).contains(hit.getLocation());
    }

    /** Where the head turns once risen. */
    private Vec3 pivot() {
        return new Vec3(worldPosition.getX() + 0.5, worldPosition.getY() + 1 + TurretRules.LIFT + TurretRules.PIVOT,
                worldPosition.getZ() + 0.5);
    }

    private Vec3 targetAt() {
        if (level.isClientSide) {
            Entity foe = targetId < 0 ? null : level.getEntity(targetId);
            return foe != null ? AirFoes.centre(foe) : shipAt;
        }
        if (ship != null) {
            AABB box = EnemyShips.of((ServerLevel) level).target((ServerLevel) level, ship);
            return box == null ? null : box.getCenter();
        }
        return target == null || !target.isAlive() ? null : AirFoes.centre(target);
    }

    private void fire(ServerLevel world) {
        long now = world.getGameTime();
        if (now - lastShot < DefenseConfig.COOLDOWN.get() && now >= lastShot || target == null && ship == null) {
            return;
        }
        Vec3 at = targetAt();
        if (at == null) {
            return;
        }
        int quarters = TurretPlan.quarters(facing());
        Vec3 to = at.subtract(pivot());
        if (Math.abs(TurretRules.wrap(TurretRules.yawTo(to.x, to.z, quarters) - yaw)) > 6 && tilt > 5
                || Math.abs(TurretRules.tiltTo(to.x, to.y, to.z) - tilt) > 6) {
            return;
        }
        AirFoes foes = AirFoes.of(world);
        UUID id = ship != null ? ship : target.getUUID();
        double health = ship != null ? EnemyShips.of(world).left(ship) : AirFoes.health(target);
        double damage = ship != null || !(target instanceof net.minecraft.world.entity.LivingEntity) ? 1 : DefenseConfig.DAMAGE.get();
        if (!TurretRules.worthFiring(health, damage, foes.inFlight(id))
                || target != null && !AirFoes.isFoe(target) || !takeMissile()) {
            return;
        }
        lastShot = now;
        double[] way = TurretRules.tubes(yaw, tilt, quarters);
        double[] side = TurretRules.tubes(yaw + 90, 90, quarters);
        double away = (shots++ & 1) == 0 ? TurretRules.SIDE : -TurretRules.SIDE;
        Vec3 dir = new Vec3(way[0], way[1], way[2]);
        Vec3 muzzle = pivot().add(dir.scale(TurretRules.MUZZLE)).add(side[0] * away, 0, side[2] * away);
        world.addFreshEntity(TurretMissile.launch(world, house, muzzle, dir, target, ship));
        foes.launched(id);
        world.playSound(null, muzzle.x, muzzle.y, muzzle.z, SoundEvents.FIREWORK_ROCKET_LAUNCH, SoundSource.BLOCKS, 2, 0.6f);
        world.sendParticles(ParticleTypes.LARGE_SMOKE, muzzle.x, muzzle.y, muzzle.z, 8, 0.3, 0.2, 0.3, 0.02);
        ammo = ammo();
        setChanged();
        sendData();
    }

    // ------------------------------------------------------------------ missiles, in the two barrels of the base

    private int ammo() {
        int count = 0;
        for (BlockPos offset : BARRELS) {
            if (barrel(offset) instanceof Container box) {
                count += box.countItem(DuneDefenses.MISSILE_ITEM.get());
            }
        }
        return count;
    }

    private BlockEntity barrel(BlockPos offset) {
        int[] flat = TurretRules.rotate(offset.getX(), offset.getZ(), TurretPlan.quarters(facing()));
        BlockPos pos = worldPosition.offset(flat[0], offset.getY(), flat[1]);
        return level.isLoaded(pos) ? level.getBlockEntity(pos) : null;
    }

    private boolean takeMissile() {
        for (BlockPos offset : BARRELS) {
            if (barrel(offset) instanceof Container box) {
                for (int slot = 0; slot < box.getContainerSize(); slot++) {
                    if (box.getItem(slot).is(DuneDefenses.MISSILE_ITEM.get())) {
                        box.removeItem(slot, 1);
                        box.setChanged();
                        return true;
                    }
                }
            }
        }
        return false;
    }

    // ------------------------------------------------------------------ save and packets

    @Override
    protected void write(CompoundTag tag, HolderLookup.Provider registries, boolean clientPacket) {
        super.write(tag, registries, clientPacket);
        tag.putString("House", TurretPlan.HOUSES.get(house));
        tag.putFloat("Progress", progress);
        tag.putBoolean("Raise", raise);
        tag.putInt("Missiles", ammo);
        tag.putLong("Ghost", ghostUntil);
        if (clientPacket) {
            tag.putFloat("Yaw", yaw);
            tag.putFloat("Tilt", tilt);
            tag.putInt("Target", targetId);
            tag.putInt("Rise", DefenseConfig.RISE.get());
            Vec3 at = ship == null || level == null ? null : targetAt();
            if (at != null) {
                tag.putDouble("X", at.x);
                tag.putDouble("Y", at.y);
                tag.putDouble("Z", at.z);
            }
            return;
        }
        ListTag list = new ListTag();
        for (Kept one : kept) {
            CompoundTag entry = new CompoundTag();
            entry.putIntArray("At", new int[] {one.offset.getX(), one.offset.getY(), one.offset.getZ()});
            entry.put("State", NbtUtils.writeBlockState(one.state));
            if (one.data != null) {
                entry.put("Data", one.data);
            }
            list.add(entry);
        }
        tag.put("Kept", list);
    }

    @Override
    protected void read(CompoundTag tag, HolderLookup.Provider registries, boolean clientPacket) {
        super.read(tag, registries, clientPacket);
        house = Math.max(0, TurretPlan.HOUSES.indexOf(tag.getString("House")));
        raise = tag.getBoolean("Raise");
        ammo = tag.getInt("Missiles");
        ghostUntil = tag.getLong("Ghost");
        float now = tag.getFloat("Progress");
        if (clientPacket) {
            targetId = tag.getInt("Target");
            rise = Math.max(1, tag.getInt("Rise"));
            shipAt = tag.contains("X") ? new Vec3(tag.getDouble("X"), tag.getDouble("Y"), tag.getDouble("Z")) : null;
            // a client in step keeps its own movement: no jerk
            if (Math.abs(now - progress) > Math.max(4, 4 * TurretRules.OUT / rise) || now == 0 || now == TurretRules.OUT) {
                progress = now;
            }
            if (Math.abs(TurretRules.wrap(tag.getFloat("Yaw") - yaw)) > 3 * TurretRules.TURN) {
                yaw = tag.getFloat("Yaw");
                tilt = tag.getFloat("Tilt");
            }
            return;
        }
        progress = now;
        verified = false;
        List<Kept> list = new ArrayList<>();
        for (Tag element : tag.getList("Kept", Tag.TAG_COMPOUND)) {
            CompoundTag entry = (CompoundTag) element;
            int[] at = entry.getIntArray("At");
            list.add(new Kept(new BlockPos(at[0], at[1], at[2]),
                    NbtUtils.readBlockState(registries.lookupOrThrow(Registries.BLOCK), entry.getCompound("State")),
                    entry.contains("Data") ? entry.getCompound("Data") : null));
        }
        kept = list;
    }

    @Override
    protected AABB createRenderBoundingBox() {
        return new AABB(worldPosition).inflate(5, 0, 5).expandTowards(0, 2 * ROOF + 3, 0);
    }

    // ------------------------------------------------------------------ for the client and the tests

    public boolean showsPlan() {
        return !assembled() && level.getGameTime() < ghostUntil;
    }

    public int missiles() {
        return ammo;
    }

    /** Client: is the well of the head closed by solid blocks on its four sides? Looked up once a second at most. */
    public boolean walled() {
        long now = level.getGameTime();
        if (now >= walledUntil || now < walledUntil - WALLED_TICKS) {
            walledUntil = now + WALLED_TICKS;
            walled = TurretPlan.walled(at -> level.getBlockState(at).isSolidRender(level, at), worldPosition);
        }
        return walled;
    }

    public float progress(float partial) {
        return lastProgress + (progress - lastProgress) * partial;
    }

    public float yaw(float partial) {
        return lastYaw + TurretRules.wrap(yaw - lastYaw) * partial;
    }

    public float tilt(float partial) {
        return lastTilt + (tilt - lastTilt) * partial;
    }

    String describe() {
        return "assembled=" + assembled() + " house=" + TurretPlan.HOUSES.get(house) + " kept=" + kept.size()
                + " speed=" + getSpeed() + " raise=" + raise + " progress=" + progress + " yaw=" + yaw + " tilt=" + tilt
                + " missiles=" + ammo() + " target=" + (ship != null ? "ship" : target == null ? "none" : target.getType().toShortString())
                + " shots=" + shots + " covered=" + covered + " onShip=" + onShip;
    }

    // the three below: tests only, see TurretCommand
    void setHouse(int value) {
        house = value;
    }

    TurretPlan.Gap gap() {
        return plan().check(level::getBlockState, worldPosition);
    }

    void press(ServerLevel world) {
        if (assembled()) {
            release(world, true);
        } else if (gap() == null && blockAbove() == null) {
            assemble();
        }
    }
}
