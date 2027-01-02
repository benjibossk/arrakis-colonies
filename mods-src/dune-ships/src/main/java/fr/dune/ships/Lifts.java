package fr.dune.ships;

import dev.ryanhcode.sable.api.sublevel.ServerSubLevelContainer;
import dev.ryanhcode.sable.api.sublevel.SubLevelContainer;
import dev.ryanhcode.sable.companion.math.BoundingBox3dc;
import dev.ryanhcode.sable.sublevel.ServerSubLevel;
import dev.ryanhcode.sable.sublevel.storage.SubLevelRemovalReason;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.Container;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import net.neoforged.neoforge.event.tick.ServerTickEvent;
import org.jetbrains.annotations.Nullable;
import org.joml.Vector3dc;

/**
 * What a carrier may lift, for the scripts of the pack (dune_harvest.js). A script offers a box of blocks under a key;
 * only offered boxes can be hooked, so a pilot never takes a building. The key goes with the cargo and is saved with it.
 */
public final class Lifts {
    /** Name of every hooked craft: one that no carrier holds is a wreck. */
    static final String CARGO = "dune_cargo";
    /** How far from the middle of the box, and how high above its roof, a carrier can hook it. */
    private static final double REACH = 6;
    private static final double HEIGHT = 20;
    /** A carrier resting on the load it has just let go still finds it. */
    private static final double TOUCH = 1;
    /** From this far a pilot is told how to come closer. */
    private static final double NEAR = 48;
    private static final int SWEEP = 20;
    /** A cargo let go is a wreck once it lies still, or after thirty seconds. */
    private static final int WRECK_AFTER = 100;
    private static final int WRECK_AT_LAST = 600;
    /** Name of a craft set down whole, and for how long it has been standing. Left alone for long it is a wreck too. */
    private static final String STANDING = "dune_cargo_standing";
    static final int LEFT_MINUTES = 20;

    private static final Map<String, Offer> OFFERS = new HashMap<>();
    private static final Set<HelmBlockEntity> CARRIERS = new HashSet<>();
    private static final Map<UUID, Integer> ADRIFT = new HashMap<>();
    private static Guard guard = (player, key) -> true;
    private static Lost lost = (level, key) -> {
    };

    private Lifts() {
    }

    private record Offer(ResourceKey<Level> level, BoundingBox box, int roof) {
        double off(Vector3dc ship) {
            return Math.hypot(ship.x() - (box.minX() + box.maxX() + 1) / 2.0,
                    ship.z() - (box.minZ() + box.maxZ() + 1) / 2.0);
        }
    }

    /** Asked just before the blocks are lifted. The one who refuses tells the player why. */
    @FunctionalInterface
    public interface Guard {
        boolean test(ServerPlayer player, String key);
    }

    /** Told when a cargo let go on the way has broken up. */
    @FunctionalInterface
    public interface Lost {
        void accept(ServerLevel level, String key);
    }

    public static void setGuard(Guard newGuard) {
        guard = newGuard;
    }

    public static void setLost(Lost newLost) {
        lost = newLost;
    }

    /** Everything in the box that is not ground goes with the machine. The roof is where most of its top is. */
    public static void offer(ServerLevel level, String key, int x1, int y1, int z1, int x2, int y2, int z2, int roof) {
        OFFERS.put(key, new Offer(level.dimension(), BoundingBox.fromCorners(new BlockPos(x1, y1, z1),
                new BlockPos(x2, y2, z2)), roof));
    }

    public static void withdraw(String key) {
        OFFERS.remove(key);
    }

    /** Every cargo in the air, or on the ground still hooked. */
    public static List<Carried> carried(MinecraftServer server) {
        List<Carried> all = new ArrayList<>();
        for (HelmBlockEntity helm : List.copyOf(CARRIERS)) {
            ServerSubLevel craft = helm.isRemoved() ? null : helm.craft();
            Cargo cargo = helm.cargo();
            ServerSubLevel load = craft == null || cargo == null ? null : cargo.craft(craft.getLevel());
            if (load == null) {
                CARRIERS.remove(helm);
            } else if (craft.getLevel().getServer() == server && !cargo.winching()) {
                all.add(new Carried(helm, craft, load, cargo.key));
            }
        }
        return all;
    }

    public record Carried(HelmBlockEntity helm, ServerSubLevel ship, ServerSubLevel load, String key) {
        public ServerLevel level() {
            return ship.getLevel();
        }

        public double x() {
            return load.logicalPose().position().x();
        }

        public double y() {
            return load.boundingBox().minY();
        }

        public double z() {
            return load.logicalPose().position().z();
        }

        /** In blocks per second. */
        public double speed() {
            return ship.latestLinearVelocity.length();
        }

        /** Names of the players on the ship or on its cargo, the pilot first. */
        public List<String> aboard() {
            List<String> names = new ArrayList<>();
            ServerPlayer pilot = helm.pilot();
            if (pilot != null) {
                names.add(pilot.getScoreboardName());
            }
            for (ServerSubLevel craft : List.of(ship, load)) {
                for (Entity entity : ShipBuilder.passengers(craft)) {
                    if (entity instanceof ServerPlayer player && !names.contains(player.getScoreboardName())) {
                        names.add(player.getScoreboardName());
                    }
                }
            }
            return names;
        }

        /** How many of this item its chests hold. */
        public int count(String item) {
            int count = 0;
            for (var holder : load.getPlot().getLoadedChunks()) {
                for (BlockEntity entity : holder.getChunk().getBlockEntities().values()) {
                    if (entity instanceof Container container) {
                        for (int i = 0; i < container.getContainerSize(); i++) {
                            ItemStack stack = container.getItem(i);
                            if (BuiltInRegistries.ITEM.getKey(stack.getItem()).toString().equals(item)) {
                                count += stack.getCount();
                            }
                        }
                    }
                }
            }
            return count;
        }

        /** Empties its chests of everything but this item, for the crew: what they stowed there is theirs. */
        public List<ItemStack> unload(String except) {
            List<ItemStack> stowed = new ArrayList<>();
            for (var holder : load.getPlot().getLoadedChunks()) {
                for (BlockEntity entity : holder.getChunk().getBlockEntities().values()) {
                    if (entity instanceof Container container) {
                        for (int i = 0; i < container.getContainerSize(); i++) {
                            ItemStack stack = container.getItem(i);
                            if (!stack.isEmpty() && !BuiltInRegistries.ITEM.getKey(stack.getItem()).toString().equals(except)) {
                                stowed.add(container.removeItemNoUpdate(i));
                            }
                        }
                    }
                }
            }
            return stowed;
        }

        /** The cargo is taken over: it goes away with all it holds. */
        public void deliver() {
            helm.unhook();
            remove(load);
        }
    }

    // ---------- the pilot ----------

    @Nullable
    private static Map.Entry<String, Offer> nearest(ServerSubLevel ship) {
        Map.Entry<String, Offer> best = null;
        Vector3dc at = ship.logicalPose().position();
        for (Map.Entry<String, Offer> entry : OFFERS.entrySet()) {
            Offer offer = entry.getValue();
            if (offer.level == ship.getLevel().dimension() && offer.off(at) <= NEAR
                    && (best == null || offer.off(at) < best.getValue().off(at))) {
                best = entry;
            }
        }
        return best;
    }

    private static double above(ServerSubLevel ship, Offer offer) {
        return ship.boundingBox().minY() - offer.roof - 1;
    }

    /** A craft set down earlier that is now in reach under the ship. */
    @Nullable
    private static ServerSubLevel standing(ServerSubLevel ship) {
        ServerSubLevelContainer container = SubLevelContainer.getContainer(ship.getLevel());
        if (container == null) {
            return null;
        }
        Vector3dc at = ship.logicalPose().position();
        for (ServerSubLevel craft : container.getAllSubLevels()) {
            if (craft != ship && !craft.isRemoved() && STANDING.equals(craft.getName())) {
                BoundingBox3dc box = craft.boundingBox();
                double above = ship.boundingBox().minY() - box.maxY();
                if (above >= -TOUCH && above <= HEIGHT && Math.hypot(at.x() - (box.minX() + box.maxX()) / 2,
                        at.z() - (box.minZ() + box.maxZ()) / 2) <= REACH) {
                    return craft;
                }
            }
        }
        return null;
    }

    static void setDown(ServerSubLevel load) {
        CompoundTag mark = load.getUserDataTag() == null ? new CompoundTag() : load.getUserDataTag();
        mark.putInt(STANDING, 0);
        load.setUserDataTag(mark);
        load.setName(STANDING);
        ADRIFT.remove(load.getUniqueId());
    }

    /** True once nobody came back for it. */
    private static boolean leftAlone(ServerSubLevel craft) {
        CompoundTag mark = craft.getUserDataTag() == null ? new CompoundTag() : craft.getUserDataTag();
        int age = mark.getInt(STANDING) + SWEEP;
        mark.putInt(STANDING, age);
        craft.setUserDataTag(mark);
        return age >= LEFT_MINUTES * 1200;
    }

    static boolean ready(ServerSubLevel ship) {
        if (standing(ship) != null) {
            return true;
        }
        Map.Entry<String, Offer> entry = nearest(ship);
        return entry != null && inReach(ship, entry.getValue());
    }

    private static boolean inReach(ServerSubLevel ship, Offer offer) {
        double above = above(ship, offer);
        return offer.off(ship.logicalPose().position()) <= REACH && above >= 0 && above <= HEIGHT;
    }

    /** Winches up what was set down whole under the ship, if anything was. */
    static boolean again(HelmBlockEntity helm, ServerSubLevel ship) {
        ServerSubLevel load = standing(ship);
        if (load == null) {
            return false;
        }
        helm.winch(ship, load, load.getUserDataTag() == null ? "" : load.getUserDataTag().getString(CARGO));
        return true;
    }

    /** The pilot pressed the hook key with nothing under the ship. */
    static void hook(HelmBlockEntity helm, ServerSubLevel ship, ServerPlayer pilot) {
        if (again(helm, ship)) {
            ship.getLevel().playSound(null, pilot.blockPosition(), SoundEvents.CHAIN_PLACE, SoundSource.BLOCKS, 3, 0.5F);
            return;
        }
        Map.Entry<String, Offer> entry = nearest(ship);
        if (entry == null) {
            say(pilot, "nothing_to_lift");
            return;
        }
        Offer offer = entry.getValue();
        if (!inReach(ship, offer)) {
            say(pilot, "lift_place", Math.round(offer.off(ship.logicalPose().position())),
                    (int) REACH, Math.round(above(ship, offer)), (int) HEIGHT);
            return;
        }
        ServerLevel level = ship.getLevel();
        if (!level.hasChunksAt(offer.box.minX(), offer.box.minZ(), offer.box.maxX(), offer.box.maxZ())) {
            say(pilot, "not_loaded");
            return;
        }
        String key = entry.getKey();
        try {
            if (!guard.test(pilot, key)) {
                return;
            }
        } catch (RuntimeException e) {
            DuneShips.LOGGER.error("The script refused to say whether {} may be lifted", key, e);
            say(pilot, "failed");
            return;
        }
        OFFERS.remove(key);
        ServerSubLevel load = Cargo.lift(level, offer.box);
        if (load == null) {
            say(pilot, "nothing_to_lift");
            return;
        }
        helm.winch(ship, load, key);
        level.playSound(null, pilot.blockPosition(), SoundEvents.CHAIN_PLACE, SoundSource.BLOCKS, 3, 0.5F);
    }

    private static void say(ServerPlayer pilot, String key, Object... args) {
        pilot.displayClientMessage(Component.translatable("message.dune_ships." + key, args), true);
    }

    // ---------- nothing stays adrift ----------

    /** Called by each helm that holds something, every tick. */
    static void holds(HelmBlockEntity helm, UUID cargo) {
        CARRIERS.add(helm);
        ADRIFT.remove(cargo);
    }

    static void tick(ServerTickEvent.Post event) {
        MinecraftServer server = event.getServer();
        if (server.getTickCount() % SWEEP != 0) {
            return;
        }
        for (ServerLevel level : server.getAllLevels()) {
            ServerSubLevelContainer container = SubLevelContainer.getContainer(level);
            if (container == null) {
                continue;
            }
            for (ServerSubLevel craft : List.copyOf(container.getAllSubLevels())) {
                if (!craft.isRemoved() && STANDING.equals(craft.getName())) {
                    if (leftAlone(craft)) {
                        wreck(craft);
                    }
                    continue;
                }
                if (craft.isRemoved() || !CARGO.equals(craft.getName())) {
                    continue;
                }
                int age = ADRIFT.merge(craft.getUniqueId(), SWEEP, Integer::sum);
                if (age >= WRECK_AT_LAST || age >= WRECK_AFTER && craft.latestLinearVelocity.length() < 1) {
                    wreck(craft);
                }
            }
        }
    }

    private static void wreck(ServerSubLevel craft) {
        ServerLevel level = craft.getLevel();
        Vector3dc at = craft.logicalPose().position();
        BoundingBox3dc box = craft.boundingBox();
        level.sendParticles(ParticleTypes.EXPLOSION_EMITTER, at.x(), at.y(), at.z(), 12,
                (box.maxX() - box.minX()) / 4, 2, (box.maxZ() - box.minZ()) / 4, 0);
        level.sendParticles(ParticleTypes.CAMPFIRE_SIGNAL_SMOKE, at.x(), at.y(), at.z(), 60,
                (box.maxX() - box.minX()) / 4, 2, (box.maxZ() - box.minZ()) / 4, 0.02);
        level.playSound(null, BlockPos.containing(at.x(), at.y(), at.z()), SoundEvents.GENERIC_EXPLODE.value(),
                SoundSource.BLOCKS, 8, 0.6F);
        String key = craft.getUserDataTag() == null ? "" : craft.getUserDataTag().getString(CARGO);
        remove(craft);
        try {
            lost.accept(level, key);
        } catch (RuntimeException e) {
            DuneShips.LOGGER.error("The script failed on the loss of {}", key, e);
        }
    }

    /**
     * Every craft of a level, for the scripts: id to "x y z" (Rhino cannot read a Java array
     * of numbers: the numbers go as text). The scripts cannot ask Sable themselves: on a dedicated
     * server its container class names a client class, and Rhino then sees none of its methods.
     */
    public static Map<String, String> crafts(ServerLevel level) {
        Map<String, String> all = new HashMap<>();
        ServerSubLevelContainer container = SubLevelContainer.getContainer(level);
        if (container != null) {
            for (ServerSubLevel craft : List.copyOf(container.getAllSubLevels())) {
                if (!craft.isRemoved()) {
                    Vector3dc at = craft.logicalPose().position();
                    all.put(craft.getUniqueId().toString(), at.x() + " " + at.y() + " " + at.z());
                }
            }
        }
        return all;
    }

    /** Takes a craft out of the world, for the scripts. False when it is not loaded. */
    public static boolean takeAway(ServerLevel level, String id) {
        ServerSubLevelContainer container = SubLevelContainer.getContainer(level);
        if (container != null) {
            for (ServerSubLevel craft : List.copyOf(container.getAllSubLevels())) {
                if (!craft.isRemoved() && craft.getUniqueId().toString().equals(id)) {
                    remove(craft);
                    return true;
                }
            }
        }
        return false;
    }

    /** Whoever stands on it falls slowly. */
    private static void remove(ServerSubLevel craft) {
        for (Entity entity : ShipBuilder.passengers(craft)) {
            if (entity instanceof ServerPlayer player) {
                player.stopRiding();
                player.resetFallDistance();
                player.addEffect(new MobEffectInstance(MobEffects.SLOW_FALLING, 600, 0, false, false));
            }
        }
        ADRIFT.remove(craft.getUniqueId());
        ServerSubLevelContainer container = SubLevelContainer.getContainer(craft.getLevel());
        if (container != null) {
            container.removeSubLevel(craft, SubLevelRemovalReason.REMOVED);
        }
    }

    static void clear() {
        OFFERS.clear();
        CARRIERS.clear();
        ADRIFT.clear();
    }
}
