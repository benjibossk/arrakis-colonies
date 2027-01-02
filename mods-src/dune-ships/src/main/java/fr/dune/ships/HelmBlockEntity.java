package fr.dune.ships;

import dev.ryanhcode.sable.Sable;
import dev.ryanhcode.sable.api.block.BlockEntitySubLevelActor;
import dev.ryanhcode.sable.api.physics.constraint.FixedConstraintConfiguration;
import dev.ryanhcode.sable.api.physics.constraint.FixedConstraintHandle;
import dev.ryanhcode.sable.api.physics.handle.RigidBodyHandle;
import dev.ryanhcode.sable.companion.math.BoundingBox3d;
import dev.ryanhcode.sable.companion.math.BoundingBox3dc;
import dev.ryanhcode.sable.companion.math.Pose3d;
import dev.ryanhcode.sable.physics.config.dimension_physics.DimensionPhysicsData;
import dev.ryanhcode.sable.sublevel.ServerSubLevel;
import dev.ryanhcode.sable.sublevel.SubLevel;
import dev.ryanhcode.sable.sublevel.system.SubLevelPhysicsSystem;
import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.HolderLookup;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.NbtUtils;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.util.Mth;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.BlockHitResult;
import net.neoforged.neoforge.network.PacketDistributor;
import org.jetbrains.annotations.Nullable;
import org.joml.Quaterniond;
import org.joml.Vector3d;

/**
 * The suspensor drive. Sable calls it once per tick and once per physics step while the ship is loaded: nothing runs
 * for a ship that is not, nothing is pushed while it rests still on the ground, and its state is saved with the ship.
 */
public final class HelmBlockEntity extends BlockEntity implements BlockEntitySubLevelActor {
    /** Without a pilot the ship holds still for this long, then comes down. */
    private static final int HOVER_TICKS = 200;
    private static final int INPUT_TIMEOUT = 30;
    /** Told to go down, a ship that stays within STILL blocks for a second has landed. */
    private static final int LANDED_TICKS = 20;
    private static final double STILL = 0.3;
    /** On uneven ground it may keep rocking: after five seconds within one block it has landed too. */
    private static final int ROCKING_TICKS = 100;
    private static final double ROCKING = 1;
    /** On the ground a ship may lean as the ground does, up to this tilt (sine, about 5 degrees). */
    private static final double LEAN = 0.087;
    /** It has landed when it leans less than this (cosine, about 7 degrees). */
    private static final double LEVEL = 0.9925;
    /** Still leaning more after this long, it is held as it is. */
    private static final int GIVE_UP_TICKS = 300;
    /** A held ship looks this often whether its ground is still there. */
    private static final int GROUND_CHECK = 40;
    /** Fastest way down of a ground machine that left a cliff; it slows down near the ground. */
    private static final double DROP = 5;
    private static final double GLIDE = 1.5;
    private static final double TOUCHDOWN = 0.8;
    /** How far ahead the world must be loaded, in blocks. */
    private static final int LOOK_AHEAD = 24;
    /** A ground machine stops before a step higher than this. */
    private static final int MAX_STEP = 6;
    private static final double COLUMN_STEP = 8;
    /** A ship with blades looks at the ground it will be over in so many seconds. */
    private static final double[] AHEAD = {0.7, 1.4, 2.2};
    /** With a cargo a ship is this much slower. */
    private static final double LADEN = 0.8;
    /** How far above the ground a load is kept. */
    private static final double LADEN_CLEAR = 3;
    /** A laden ship that leans more than 35 degrees for ten seconds is stuck. */
    private static final double SNAG_LEVEL = 0.82;
    private static final int SNAG_TICKS = 200;
    /** The cargo is let go when the key is pressed again within this time. */
    private static final int RELEASE_TICKS = 60;
    /** A cargo that does not come back with its carrier for this long is lost. */
    private static final int MISSING_TICKS = 600;
    private static final String TOLD = "dune_ships_wings_told";

    @Nullable
    private ResourceLocation ship;
    private BlockPos seatOffset = BlockPos.ZERO;
    private double fuel;
    private boolean landed;
    private int unmanned = HOVER_TICKS;
    /** Built with the hull whose blades the clients draw; an older one keeps its blades of blocks and its old flight. */
    private boolean winged;
    /** Built with the hull the lift balloons belong to: on an older one they would hang beside it. */
    private boolean ballooned;

    // not saved
    @Nullable
    private ShipDefinition definition;
    @Nullable
    private ServerPlayer pilot;
    private float forward;
    private float turn;
    private float up;
    private int inputAge;
    private int orderTicks;
    private int clock;
    private int releaseAsked = -RELEASE_TICKS;
    private int stillTicks;
    private int touchTicks;
    private int landingTicks;
    private double stillLow;
    private double stillHigh;
    private boolean blocked;
    private double lastY = Double.NaN;
    private double holdY = Double.NaN;
    private boolean active;
    /** Holds a landed ship to the world, so that the physics engine can put it to sleep. */
    @Nullable
    private FixedConstraintHandle anchor;
    @Nullable
    private Cargo cargo;
    private final SetDown setDown = new SetDown();
    private int snagged;
    private int missing;
    private int restGround = Integer.MIN_VALUE;
    private double targetYaw;
    private final Vector3d target = new Vector3d();
    private final WingFlight wings = new WingFlight();
    private final Vector3d upright = new Vector3d(0, 1, 0);

    public HelmBlockEntity(BlockPos pos, BlockState state) {
        super(DuneShips.HELM_ENTITY.get(), pos, state);
    }

    void setup(ResourceLocation shipId, BlockPos seat, int fuelUnits) {
        ship = shipId;
        seatOffset = seat;
        fuel = fuelUnits;
        ShipDefinition def = definition();
        winged = def != null && def.wings().isPresent();
        ballooned = def != null && def.balloons().isPresent();
        setChanged();
    }

    @Nullable
    ResourceLocation ship() {
        return ship;
    }

    int fuel() {
        return (int) fuel;
    }

    boolean landed() {
        return landed;
    }

    @Nullable
    ServerPlayer pilot() {
        return pilot;
    }

    @Nullable
    ShipDefinition definition() {
        if (definition == null && ship != null && level != null) {
            definition = level.registryAccess().registryOrThrow(ShipDefinition.REGISTRY).get(ship);
        }
        return definition;
    }

    @Nullable
    ServerSubLevel craft() {
        SubLevel subLevel = level == null ? null : Sable.HELPER.getContaining(level, worldPosition);
        return subLevel instanceof ServerSubLevel server && !server.isRemoved() ? server : null;
    }

    // ---------- the cargo ----------

    @Nullable
    Cargo cargo() {
        return cargo;
    }

    /** The craft that hangs under this one, null without one or while it is not loaded. */
    @Nullable
    private ServerSubLevel load(ServerSubLevel craft) {
        return cargo == null ? null : cargo.craft(craft.getLevel());
    }

    void hook(ServerSubLevel craft, ServerSubLevel load) {
        unhook();
        take(Cargo.level(craft, load, ""), load);
    }

    /** Pulls the load up to its place under the hull; the ship keeps still meanwhile. */
    void winch(ServerSubLevel craft, ServerSubLevel load, String key) {
        unhook();
        ShipDefinition def = definition();
        double cable = def == null || !ballooned ? 0 : def.balloons().map(ShipDefinition.Lift::cable).orElse(0.0);
        take(Cargo.winch(craft, load, getBlockState().getValue(HelmBlock.FACING), cable, key), load);
    }

    private void take(Cargo taken, ServerSubLevel load) {
        CompoundTag mark = load.getUserDataTag() == null ? new CompoundTag() : load.getUserDataTag();
        mark.putString(Lifts.CARGO, taken.key);
        load.setUserDataTag(mark);
        load.setName(Lifts.CARGO);
        cargo = taken;
        landed = false;
        holdY = Double.NaN;
        setChanged();
    }

    /** The hook key of the pilot: take what is under the ship, or, pressed twice, let it go. */
    void hookKey(ServerPlayer player) {
        ShipDefinition def = definition();
        ServerSubLevel craft = craft();
        if (def == null || !def.hook() || craft == null || player != pilot || !isPilot(player)) {
            return;
        }
        if (cargo == null) {
            Lifts.hook(this, craft, player);
        } else if (clock - releaseAsked <= RELEASE_TICKS) {
            unhook();
            releaseAsked = -RELEASE_TICKS;
        } else {
            releaseAsked = clock;
            player.displayClientMessage(Component.translatable("message.dune_ships.release"), true);
        }
    }

    void unhook() {
        if (cargo != null) {
            cargo.release();
            cargo = null;
            setChanged();
        }
    }

    /** The load stays whole where it stands, and can be hooked again. */
    private void setDown(ServerSubLevel craft) {
        ServerSubLevel load = load(craft);
        unhook();
        if (load != null) {
            Lifts.setDown(load);
            if (pilot != null) {
                pilot.displayClientMessage(Component.translatable("message.dune_ships.set_down",
                        Component.keybind("key.dune_ships.hook"), Lifts.LEFT_MINUTES), true);
            }
        }
    }

    /** The ship and what hangs under it: that is what must not touch the ground. */
    private BoundingBox3dc box(ServerSubLevel craft) {
        ServerSubLevel load = load(craft);
        return load == null ? craft.boundingBox() : new BoundingBox3d(craft.boundingBox()).expandTo(load.boundingBox());
    }

    @Override
    public Iterable<SubLevel> sable$getLoadingDependencies() {
        return sable$getConnectionDependencies();
    }

    @Override
    public Iterable<SubLevel> sable$getConnectionDependencies() {
        ServerSubLevel craft = cargo == null ? null : craft();
        ServerSubLevel load = craft == null ? null : load(craft);
        return load == null ? List.of() : List.of(load);
    }

    // ---------- the pilot ----------

    private BlockPos seat() {
        return worldPosition.offset(seatOffset);
    }

    private boolean isPilot(ServerPlayer player) {
        Entity seat = player.getVehicle();
        return seat != null && !player.isRemoved() && player.level() == level && seat.blockPosition().equals(seat());
    }

    /** The seat is looked up every fifth tick, and only while nobody is known to sit in it. */
    private void findPilot() {
        if (pilot != null && isPilot(pilot)) {
            return;
        }
        if (pilot != null) {
            pilot = null;
            release();
        }
        if (clock % 5 != 0 || level == null) {
            return;
        }
        for (Entity seat : level.getEntities((Entity) null, new AABB(seat()), Entity::isVehicle)) {
            if (seat.getFirstPassenger() instanceof ServerPlayer player && isPilot(player)) {
                pilot = player;
                return;
            }
        }
    }

    private void release() {
        forward = 0;
        turn = 0;
        up = 0;
    }

    /** Keys sent by a client: only the player who sits at this helm is listened to. */
    void steer(ServerPlayer player, ShipNetwork.Input input) {
        if (orderTicks > 0 || player != pilot || !isPilot(player)) {
            return;
        }
        forward = Mth.clamp(input.forward(), -1, 1);
        turn = Mth.clamp(input.turn(), -1, 1);
        up = Mth.clamp(input.up(), -1, 1);
        inputAge = 0;
    }

    /** Orders of the test command: they replace the pilot for a while. */
    void order(float forwardOrder, float turnOrder, float upOrder, int ticks) {
        forward = Mth.clamp(forwardOrder, -1, 1);
        turn = Mth.clamp(turnOrder, -1, 1);
        up = Mth.clamp(upOrder, -1, 1);
        orderTicks = ticks;
    }

    /** Sits the player down as if they had used the seat. */
    void takeSeat(ServerPlayer player, BlockHitResult hit) {
        if (level == null || craft() == null || player.isPassenger()) {
            return;
        }
        if (pilot != null && isPilot(pilot)) {
            player.displayClientMessage(Component.translatable("message.dune_ships.taken"), true);
            return;
        }
        BlockPos seat = seat();
        level.getBlockState(seat).useItemOn(ItemStack.EMPTY, level, player, InteractionHand.MAIN_HAND,
                new BlockHitResult(seat.getCenter(), Direction.UP, seat, false));
    }

    // ---------- fuel ----------

    void refuel(ServerPlayer player, ItemStack stack) {
        ShipDefinition def = definition();
        Fuels.Fuel source = Fuels.of(stack);
        if (def == null || source == null) {
            return;
        }
        if (!source.accepts(def.fuel())) {
            player.displayClientMessage(Component.translatable(def.fuel().equals("shuttle")
                    ? "message.dune_ships.shuttle_fuel" : "message.dune_ships.refined_only"), true);
            return;
        }
        // the last one may overfill: a tank can always be topped up, unless it is as good as full
        int count = Math.min(stack.getCount(), (int) Math.ceil((def.tank() - fuel - 200) / source.units()));
        if (count > 0) {
            fuel = Math.min(def.tank(), fuel + (double) count * source.units());
            stack.consume(count, player);
            source.giveBack(player, count);
            setChanged();
        }
        player.displayClientMessage(Component.translatable("message.dune_ships.fuel", percent(def)), true);
    }

    boolean blades() {
        return winged;
    }

    boolean gliding() {
        return winged && !landed && wings.phase() == WingFlight.Phase.GLIDING;
    }

    void addFuel(int units) {
        ShipDefinition def = definition();
        if (def != null) {
            fuel = Mth.clamp(fuel + units, 0, def.tank());
            setChanged();
        }
    }

    void setFuel(int percent) {
        ShipDefinition def = definition();
        if (def != null) {
            fuel = def.tank() * percent / 100.0;
            setChanged();
        }
    }

    private int percent(ShipDefinition def) {
        return Mth.clamp((int) Math.ceil(fuel * 100.0 / def.tank()), 0, 100);
    }

    // ---------- once per tick: what the ship should do ----------

    @Override
    public void sable$tick(ServerSubLevel craft) {
        ShipDefinition def = definition();
        if (def == null || !(level instanceof ServerLevel world)) {
            active = false;
            return;
        }
        clock++;
        findPilot();
        if (orderTicks > 0) {
            if (--orderTicks == 0) {
                release();
            }
        } else if (pilot != null && ++inputAge > INPUT_TIMEOUT) {
            release();
        }
        boolean winching = false;
        if (cargo != null) {
            ServerSubLevel load = load(craft);
            if (load != null) {
                Lifts.holds(this, cargo.id);
                CableSync.holds(craft, load, cargo);
                winching = cargo.winching();
            } else if (++missing > MISSING_TICKS) {
                // the cargo is gone for good
                unhook();
            }
        } else {
            missing = 0;
        }
        if (winching) {
            // still, with or without a pilot, until the load is in place
            release();
        }
        boolean manned = pilot != null || orderTicks > 0 || winching;
        double y = craft.logicalPose().position().y();
        double moved = Double.isNaN(lastY) ? 0 : y - lastY;
        lastY = y;

        boolean leave = landed && manned && up > 0 && fuel > 0;
        if (landed && winged) {
            // the blades open first
            leave = wings.ground(manned && fuel > 0, leave);
        }
        if (leave) {
            landed = false;
            tell();
            noise(Noise.TAKEOFF, world, craft);
            stillTicks = 0;
            touchTicks = 0;
            holdY = Double.NaN;
        }
        if (landed && Math.abs(moved) > 0.15) {
            // the ground went away, or something pushed the ship: settle again
            landed = false;
            wings.fall();
            unmanned = HOVER_TICKS;
        }
        if (landed && clock % GROUND_CHECK == 0) {
            int ground = ground(world, box(craft), 0, 0);
            if (restGround == Integer.MIN_VALUE) {
                restGround = ground;
            } else if (ground < restGround - 1) {
                landed = false;
                wings.fall();
                unmanned = HOVER_TICKS;
            }
        }
        active = !landed;
        // whoever sits at the controls keeps the engines running, on the ground too
        if (pilot != null && fuel > 0 && clock % 20 == 0) {
            BoundingBox3dc box = box(craft);
            if (landed || box.minY() - ground(world, box, 0, 0) <= Noise.LOW) {
                noise(Noise.ENGINE, world, craft);
            }
        }
        if (landed) {
            blocked = false;
            rig(craft, def);
            report(world, craft, def);
            return;
        }
        unmanned = manned ? 0 : Math.min(unmanned + 1, HOVER_TICKS);
        fuel = Math.max(0, fuel - def.burn() * (winged ? wings.burn() : 1));
        if (clock % 20 == 0) {
            setChanged();
        }
        plan(world, craft, def, manned, y, moved);
        rig(craft, def);
        report(world, craft, def);
    }

    /** What the clients must know to draw the moving parts. */
    private void rig(ServerSubLevel craft, ShipDefinition def) {
        if (!winged && !ballooned || ship == null) {
            return;
        }
        WingFlight.Phase phase = landed && wings.phase() != WingFlight.Phase.UNFOLDING ? WingFlight.Phase.FOLDED : wings.phase();
        RigSync.says(craft, ship, worldPosition, getBlockState().getValue(HelmBlock.FACING), winged ? phase.ordinal() : -1,
                winged ? wings.effort() : 0, cargo != null);
    }

    /** For the command that describes a ship. */
    String wingState() {
        return !winged ? "no moving blades" : landed ? "blades folded" : "blades " + wings.phase().name().toLowerCase(java.util.Locale.ROOT);
    }

    /** The first time someone takes off with blades, they are told what these can do. */
    private void tell() {
        if (!winged || pilot == null) {
            return;
        }
        CompoundTag kept = pilot.getPersistentData().getCompound(Player.PERSISTED_NBT_TAG);
        if (!kept.getBoolean(TOLD)) {
            kept.putBoolean(TOLD, true);
            pilot.getPersistentData().put(Player.PERSISTED_NBT_TAG, kept);
            pilot.displayClientMessage(Component.translatable("message.dune_ships.wings", Component.keybind("key.forward"),
                    Component.keybind("key.dune_ships.descend"), Component.keybind("key.back")), false);
        }
    }

    private void noise(String kind, ServerLevel world, ServerSubLevel craft) {
        BoundingBox3dc box = box(craft);
        Noise.add(kind, world, (box.minX() + box.maxX()) / 2, box.minY(), (box.minZ() + box.maxZ()) / 2, pilot);
    }

    private void plan(ServerLevel world, ServerSubLevel craft, ShipDefinition def, boolean manned, double y,
                      double moved) {
        BoundingBox3dc box = box(craft);
        boolean powered = fuel > 0;
        double up = setDown.order(this.up);
        boolean hover = def.mode() == ShipDefinition.Mode.HOVER;

        // heading, flat
        Direction front = getBlockState().getValue(HelmBlock.FACING);
        Vector3d heading = craft.logicalPose().transformNormal(
                new Vector3d(front.getStepX(), 0, front.getStepZ()), new Vector3d());
        heading.y = 0;
        if (heading.lengthSquared() < 1.0E-4) {
            heading.set(front.getStepX(), 0, front.getStepZ());
        }
        heading.normalize();

        double speed = !manned ? 0 : forward >= 0 ? forward * def.speed() : forward * def.speed() * 0.4;
        if (cargo != null) {
            speed *= LADEN;
        }
        if (!powered) {
            speed *= 0.4;
        }
        int ground = ground(world, box, 0, 0);
        blocked = false;
        double running = craft.latestLinearVelocity.x * heading.x + craft.latestLinearVelocity.z * heading.z;
        boolean coasting = winged && speed == 0 && running > 2;
        if (speed != 0 || coasting) {
            // a ship with blades may be faster than its engines, and needs the room to stop
            double reach = winged ? Math.max(LOOK_AHEAD, running * running / (2 * def.acceleration()) + 8) : LOOK_AHEAD;
            double side = coasting ? reach : Math.signum(speed) * reach;
            double dx = heading.x * side;
            double dz = heading.z * side;
            if (!open(world, box, dx, dz)
                    || hover && ground(world, box, dx * 0.5, dz * 0.5) > box.minY() + MAX_STEP) {
                blocked = true;
                speed = 0;
            } else if (hover) {
                // rise before the slope is under the machine
                ground = Math.max(ground, ground(world, box, dx * 0.35, dz * 0.35));
            }
        }

        boolean overVoid = ground <= world.getMinBuildHeight();
        double clearance = box.minY() - ground;
        // what hangs on the hook never stands on the ground: a dune would tip it over, and the ship with it. A laden ship
        // waits in the air for its pilot, and drops its load when it runs dry.
        boolean laden = cargo != null;
        if (laden && !powered && clearance < LADEN_CLEAR) {
            unhook();
            return;
        }
        // caught in the rocks: a drive this gentle never pulls it out, so the hook gives way
        snagged = laden && !cargo.winching() && top(craft).y < SNAG_LEVEL ? snagged + 1 : 0;
        if (snagged > SNAG_TICKS) {
            snagged = 0;
            unhook();
            return;
        }
        boolean leaving = !powered || !laden && !manned && unmanned >= HOVER_TICKS || hover && manned && up < 0;
        double climb;
        if (leaving) {
            climb = overVoid && !manned ? 0 : -GLIDE;
        } else if (hover) {
            double most = clearance > def.hoverHeight() + 8 ? Math.max(DROP, def.descend()) : def.descend();
            climb = Mth.clamp((ground + def.hoverHeight() - box.minY()) * 1.5, -most, def.climb());
        } else if (manned && up != 0) {
            climb = up > 0 ? up * def.climb() : up * def.descend();
        } else {
            if (Double.isNaN(holdY) || Math.abs(holdY - y) > 2) {
                holdY = y;
            }
            climb = Mth.clamp(holdY - y, -1.5, 1.5);
        }
        if (leaving || hover || manned && up != 0) {
            holdY = Double.NaN;
        }
        if (winged) {
            double ahead = clearance;
            if (running > 2) {
                for (double seconds : AHEAD) {
                    ahead = Math.min(ahead, box.minY() - ground(world, box, heading.x * running * seconds,
                            heading.z * running * seconds));
                }
            }
            wings.fly(new WingFlight.Input(def.speed(), speed, manned ? forward : 0, manned ? up : 0, running, clearance,
                    ahead, manned, powered, blocked));
            speed = wings.speed();
            if (!Double.isNaN(wings.climb())) {
                climb = wings.climb();
                holdY = Double.NaN;
            }
        }
        if (climb < 0 && !overVoid) {
            climb = Math.max(climb, -Math.max(TOUCHDOWN, clearance * 0.7));
        }
        boolean lowering = laden && powered && manned && up < 0 && speed == 0 && Math.abs(running) < 1
                && !cargo.winching() && !overVoid;
        if (lowering) {
            if (clearance < LADEN_CLEAR) {
                climb = -TOUCHDOWN;
            }
            if (setDown.lower(clearance < LADEN_CLEAR, clearance, moved, TOUCHDOWN / 20)) {
                setDown(craft);
                climb = 0;
            }
        } else if (laden && powered && !cargo.winching() && !overVoid) {
            climb = Math.max(climb, Math.min(1.5, (LADEN_CLEAR - clearance) * 0.7));
        }
        if (climb > 0 && box.maxY() > world.getMaxBuildHeight() - 3) {
            climb = 0;
            blocked = true;
        }
        if (climb < 0 && box.minY() < world.getMinBuildHeight() + 4) {
            climb = 0;
        }

        // down is asked for and nothing gives way: the ship stands on something
        boolean landing = !setDown.held() && !(laden && powered) && (leaving || !hover && manned && up < 0) && climb <= -0.5 && speed == 0;
        touchTicks = landing && moved > climb / 20 * 0.5 ? touchTicks + 1 : 0;
        landingTicks = touchTicks > 0 ? landingTicks + 1 : Math.max(0, landingTicks - 1);
        if (landing && settled(y) && (top(craft).y > LEVEL || landingTicks > GIVE_UP_TICKS)) {
            landed = true;
            noise(Noise.LAND, world, craft);
            restGround = ground;
            landingTicks = 0;
            active = false;
            stillTicks = 0;
            touchTicks = 0;
            setChanged();
            return;
        }
        if (!landing) {
            stillTicks = 0;
        }
        target.set(heading.x * speed, climb, heading.z * speed);
        double pitch = winged ? Math.toRadians(wings.pitch()) : 0;
        upright.set(heading.x * Math.sin(pitch), Math.cos(pitch), heading.z * Math.sin(pitch));
        targetYaw = manned && powered ? Math.toRadians(turn * def.turn()) : 0;
    }

    /** Has the ship stopped going down? Judged on how far it moved, since a ship on a dune rocks for a long time. */
    private boolean settled(double y) {
        if (stillTicks == 0 || Math.max(stillHigh, y) - Math.min(stillLow, y) > ROCKING) {
            stillTicks = 0;
            stillLow = y;
            stillHigh = y;
        }
        stillTicks++;
        stillLow = Math.min(stillLow, y);
        stillHigh = Math.max(stillHigh, y);
        return stillTicks >= ROCKING_TICKS || stillTicks >= LANDED_TICKS && stillHigh - stillLow < STILL;
    }

    /** Highest ground under the box, moved by dx and dz: a column every few blocks, from the height map. */
    private static int ground(ServerLevel world, BoundingBox3dc box, double dx, double dz) {
        int highest = world.getMinBuildHeight();
        int across = Mth.ceil((box.maxX() - box.minX()) / COLUMN_STEP);
        int along = Mth.ceil((box.maxZ() - box.minZ()) / COLUMN_STEP);
        for (int i = 0; i <= across; i++) {
            for (int k = 0; k <= along; k++) {
                int x = Mth.floor(Mth.lerp((double) i / across, box.minX(), box.maxX()) + dx);
                int z = Mth.floor(Mth.lerp((double) k / along, box.minZ(), box.maxZ()) + dz);
                if (world.hasChunk(x >> 4, z >> 4)) {
                    highest = Math.max(highest, world.getHeight(Heightmap.Types.MOTION_BLOCKING, x, z));
                }
            }
        }
        return highest;
    }

    /** Is the world running, and inside its border, where the box would be? */
    private static boolean open(ServerLevel world, BoundingBox3dc box, double dx, double dz) {
        for (int i = 0; i < 3; i++) {
            for (int k = 0; k < 3; k++) {
                BlockPos pos = BlockPos.containing(Mth.lerp(i / 2.0, box.minX(), box.maxX()) + dx, 64,
                        Mth.lerp(k / 2.0, box.minZ(), box.maxZ()) + dz);
                if (!world.isPositionEntityTicking(pos) || !world.getWorldBorder().isWithinBounds(pos)) {
                    return false;
                }
            }
        }
        return true;
    }

    private void report(ServerLevel world, ServerSubLevel craft, ShipDefinition def) {
        if (pilot == null || clock % 5 != 0) {
            return;
        }
        BoundingBox3dc box = box(craft);
        int ground = ground(world, box, 0, 0);
        int height = ground <= world.getMinBuildHeight() ? -1 : Math.max(0, Mth.floor(box.minY() - ground));
        double speed = Math.hypot(craft.latestLinearVelocity.x, craft.latestLinearVelocity.z);
        int flags = (landed ? ShipNetwork.Status.LANDED : 0) | (blocked ? ShipNetwork.Status.BLOCKED : 0);
        if (cargo != null) {
            flags |= cargo.winching() ? ShipNetwork.Status.WINCHING : ShipNetwork.Status.LADEN;
        } else if (def.hook() && Lifts.ready(craft)) {
            flags |= ShipNetwork.Status.HOOK;
        }
        if (winged && !landed && fuel > 0) {
            flags |= wings.phase() == WingFlight.Phase.GLIDING ? ShipNetwork.Status.GLIDING
                    : wings.phase() == WingFlight.Phase.DIVING ? ShipNetwork.Status.DIVING : 0;
        }
        PacketDistributor.sendToPlayer(pilot, new ShipNetwork.Status(worldPosition, percent(def),
                (int) Math.round(speed * 10), height, (byte) flags));
    }

    // ---------- once per physics step: get there gently ----------

    @Override
    public void sable$physicsTick(ServerSubLevel craft, RigidBodyHandle handle, double step) {
        ShipDefinition def = definition;
        if (def == null || level == null || !handle.isValid()) {
            return;
        }
        if (landed) {
            hold(craft, handle);
            ServerSubLevel load = load(craft);
            if (load != null) {
                cargo.tie(craft, load);
            }
            return;
        }
        letGo();
        if (!active) {
            return;
        }
        Vector3d gravity = DimensionPhysicsData.getGravity(level, craft.logicalPose().position());

        // towards the wanted speed, never faster than the drive allows; the suspensor cancels the weight
        Vector3d linear = target.sub(handle.getLinearVelocity(new Vector3d()), new Vector3d());
        double flat = Math.hypot(linear.x, linear.z);
        double most = def.acceleration() * step;
        if (flat > most) {
            linear.x *= most / flat;
            linear.z *= most / flat;
        }
        double lift = 6.0 * step;
        linear.y = Mth.clamp(linear.y, -lift, lift);
        linear.sub(gravity.mul(step));

        // upright, turning at the wanted rate
        Vector3d top = top(craft);
        Vector3d angular = new Vector3d(top).cross(upright);
        if (top.y < 0 && angular.lengthSquared() < 0.01) {
            angular.set(1, 0, 0);
        }
        double lean = angular.length();
        if (touchTicks > 3 && top.y > 0 && lean > 1.0E-6) {
            // on the ground: do not fight its slope, that is what keeps a ship rocking, only what is too steep to walk
            angular.mul(Math.max(0, 1 - LEAN / lean));
        }
        limit(angular.mul(4), 1.2);
        angular.y += targetYaw;
        angular.sub(handle.getAngularVelocity(new Vector3d()));
        limit(angular, 5.0 * step);

        handle.addLinearAndAngularVelocity(linear, angular);
        ServerSubLevel load = load(craft);
        if (load != null) {
            // gravity already holds what it adds in this step
            Vector3d speed = handle.getLinearVelocity(new Vector3d()).add(gravity);
            cargo.carry(craft, load, speed, handle.getAngularVelocity(new Vector3d()), gravity, step);
        }
    }

    private static Vector3d top(ServerSubLevel craft) {
        return craft.logicalPose().transformNormal(new Vector3d(0, 1, 0), new Vector3d()).normalize();
    }

    /**
     * Ties a landed ship to the world where it stands. It then comes to a complete rest, and after two seconds the
     * physics engine stops working on it and on its contacts. The tie is not saved: it is made again after a load.
     */
    private void hold(ServerSubLevel craft, RigidBodyHandle handle) {
        if (anchor != null && anchor.isValid()) {
            return;
        }
        handle.addLinearAndAngularVelocity(handle.getLinearVelocity(new Vector3d()).negate(),
                handle.getAngularVelocity(new Vector3d()).negate());
        Pose3d pose = craft.logicalPose();
        anchor = SubLevelPhysicsSystem.require(craft.getLevel()).getPipeline().addConstraint(null, craft,
                new FixedConstraintConfiguration(new Vector3d(pose.position()), new Vector3d(pose.rotationPoint()),
                        new Quaterniond(pose.orientation())));
    }

    /** Also for a helm that is taken away; not when its chunk unloads, the engine drops the tie with the ship. */
    void letGo() {
        if (anchor != null) {
            if (anchor.isValid()) {
                anchor.remove();
            }
            anchor = null;
        }
    }

    private static void limit(Vector3d vector, double length) {
        double now = vector.length();
        if (now > length) {
            vector.mul(length / now);
        }
    }

    // ---------- saved with the ship ----------

    @Override
    protected void saveAdditional(CompoundTag tag, HolderLookup.Provider registries) {
        super.saveAdditional(tag, registries);
        if (ship != null) {
            tag.putString("Ship", ship.toString());
        }
        tag.put("Seat", NbtUtils.writeBlockPos(seatOffset));
        tag.putDouble("Fuel", fuel);
        tag.putBoolean("Landed", landed);
        tag.putInt("Unmanned", unmanned);
        if (winged) {
            tag.putBoolean("Winged", true);
        }
        if (ballooned) {
            tag.putBoolean("Ballooned", true);
        }
        if (cargo != null) {
            tag.put("Cargo", cargo.save());
        }
    }

    @Override
    protected void loadAdditional(CompoundTag tag, HolderLookup.Provider registries) {
        super.loadAdditional(tag, registries);
        ship = tag.contains("Ship") ? ResourceLocation.tryParse(tag.getString("Ship")) : null;
        definition = null;
        seatOffset = NbtUtils.readBlockPos(tag, "Seat").orElse(BlockPos.ZERO);
        fuel = tag.getDouble("Fuel");
        landed = tag.getBoolean("Landed");
        unmanned = tag.contains("Unmanned") ? tag.getInt("Unmanned") : HOVER_TICKS;
        winged = tag.getBoolean("Winged");
        ballooned = tag.getBoolean("Ballooned");
        if (!landed) {
            wings.fall();
        }
        cargo = tag.contains("Cargo") ? Cargo.load(tag.getCompound("Cargo")) : null;
    }
}
