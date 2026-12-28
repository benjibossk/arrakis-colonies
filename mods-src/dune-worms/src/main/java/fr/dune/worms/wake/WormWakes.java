package fr.dune.worms.wake;

import fr.dune.worms.water.WaterGrid;
import com.mojang.logging.LogUtils;
import fr.dune.worms.DuneWorms;
import fr.dune.worms.advancements.AdvancementTriggerRegistry;
import fr.dune.worms.entity.IK.worm.WormChainEntity;
import fr.dune.worms.entity.IK.worm.WormSize;
import fr.dune.worms.entity.ModEntities;
import fr.dune.worms.helper.BiomeHelper;
import fr.dune.worms.helper.SandSink;
import fr.dune.worms.network.WakePayload;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Map;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.tags.BlockTags;
import net.minecraft.util.Mth;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.phys.Vec3;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.neoforge.event.server.ServerStoppedEvent;
import net.neoforged.neoforge.event.tick.ServerTickEvent;
import net.neoforged.neoforge.network.PacketDistributor;
import org.slf4j.Logger;

/**
 * A worm still far away. It is only a point that moves on the server: no entity, no loaded chunk. The clients in range
 * get its position twice a second and draw the crest and the plume themselves. Close to its prey it becomes a real worm.
 * When a wake starts, where it aims and when it gives up are decided by the pack (kubejs dune_wormsign.js).
 */
@EventBusSubscriber(modid = DuneWorms.MODID)
public final class WormWakes {
    /** Asked before the worm sign of a player (sprint, jumps, vehicles) spawns a worm. True: the pack takes care of it. */
    @FunctionalInterface
    public interface Caller {
        boolean call(ServerPlayer player);
    }

    private static final Logger LOGGER = LogUtils.getLogger();
    private static final int SEND_EVERY = 10;
    private static final int FADE_TICKS = 60;
    private static final int FORGOTTEN = 2400;
    /** Blocks per tick a wake never exceeds: whoever flies away faster gains time. */
    private static final double MAX_SPEED = 1.1;
    /** The wake is seen from this much further than where it started. */
    private static final double SEEN_BEYOND = 400;
    private static final double NEAREST_SPAWN = 48;
    private static final int[] SPAWN_TURNS = {0, 15, -15, 30, -30, 50, -50};

    private static final Map<Integer, Wake> WAKES = new LinkedHashMap<>();
    private static int lastId;
    private static Caller caller;

    private WormWakes() {
    }

    private static final class Wake {
        final int id;
        final ServerLevel level;
        final WormSize size;
        final double standoff;
        final double range;
        final int ticks;
        double x, z, toX, toY, toZ;
        double vx, vz;
        int age;
        int fading;
        boolean story;

        Wake(int id, ServerLevel level, WormSize size, int ticks, double distance) {
            this.id = id;
            this.level = level;
            this.size = size;
            this.ticks = Math.max(1, ticks);
            // far enough for the real worm to swim in sight before it dives (see WormChainEntity.surfaceApproach)
            this.standoff = Math.max(120, 90 * Math.sqrt(size.scale) + 8);
            this.range = distance + standoff + SEEN_BEYOND;
        }

        double gap() {
            return Math.max(0, Math.hypot(toX - x, toZ - z) - standoff);
        }

        void tick() {
            age++;
            if (fading > 0) {
                fading--;
                // it turns aside
                double cos = Math.cos(0.02), sin = Math.sin(0.02), was = vx;
                vx = vx * cos - vz * sin;
                vz = was * sin + vz * cos;
            } else {
                double before = remaining((age - 1) / (double) ticks), after = remaining(age / (double) ticks);
                double step = before <= 0 ? MAX_SPEED : gap() * (1 - after / before);
                step = Math.min(Math.min(step, MAX_SPEED), gap());
                double dx = toX - x, dz = toZ - z, dist = Math.max(0.001, Math.hypot(dx, dz));
                vx = dx / dist * step;
                vz = dz / dist * step;
            }
            x += vx;
            z += vz;
        }

        /** Share of the way left at that share of the time: it gathers speed as it comes. */
        private static double remaining(double time) {
            double t = Mth.clamp(time, 0, 1);
            return 1 - 0.6 * t - 0.4 * t * t;
        }

        void send(int state) {
            WakePayload payload = new WakePayload(id, (float) x, (float) toY, (float) z, (float) vx, (float) vz, size.scale, state);
            WormWakes.send(level, x, z, range, payload);
        }
    }

    public static void setCaller(Caller pack) {
        caller = pack;
    }

    public static boolean handled(ServerPlayer player) {
        if (caller == null) return false;
        try {
            return caller.call(player);
        } catch (RuntimeException e) {
            LOGGER.error("The pack failed to call a worm", e);
            return false;
        }
    }

    /**
     * A worm heads for this place.
     *
     * @param ticks    until it is close enough to become a real worm
     * @param distance blocks it covers in that time
     * @param angle    where it comes from, in radians (0 is east, a quarter turn is south); NaN chooses the most open sand
     * @return its number, for the other methods
     */
    public static int start(ServerLevel level, double x, double y, double z, int ticks, double distance, double angle) {
        Wake wake = new Wake(++lastId, level, WormSize.random(level.random), ticks, distance);
        double from = Double.isNaN(angle) ? openSide(level, x, y, z, distance + wake.standoff) : angle;
        wake.toX = x;
        wake.toY = y;
        wake.toZ = z;
        wake.x = x + Math.cos(from) * (distance + wake.standoff);
        wake.z = z + Math.sin(from) * (distance + wake.standoff);
        WAKES.put(wake.id, wake);
        return wake.id;
    }

    /** The noise moved: so does the end of the way. */
    public static void aim(int id, double x, double y, double z) {
        Wake wake = WAKES.get(id);
        if (wake == null) return;
        wake.toX = x;
        wake.toY = y;
        wake.toZ = z;
    }

    /** This wake belongs to a mission: the worm it becomes is tagged, and no lure takes it away. */
    public static void story(int id) {
        Wake wake = WAKES.get(id);
        if (wake != null) wake.story = true;
    }

    public static boolean running(int id) {
        Wake wake = WAKES.get(id);
        return wake != null && wake.fading == 0;
    }

    /** Close enough to become a real worm. */
    public static boolean arrived(int id) {
        Wake wake = WAKES.get(id);
        return wake != null && wake.fading == 0 && wake.gap() < 1;
    }

    public static double x(int id) {
        Wake wake = WAKES.get(id);
        return wake == null ? 0 : wake.x;
    }

    public static double z(int id) {
        Wake wake = WAKES.get(id);
        return wake == null ? 0 : wake.z;
    }

    /** The worm heard nothing more, or cannot reach its prey: it turns aside and sinks. */
    public static void giveUp(int id) {
        Wake wake = WAKES.get(id);
        if (wake != null && wake.fading == 0) wake.fading = FADE_TICKS;
    }

    public static void giveUpAll() {
        for (int id : WAKES.keySet()) giveUp(id);
    }

    /** The wake becomes a real worm that hunts this player. False when no place around takes it. */
    public static boolean surface(int id, ServerPlayer prey) {
        Wake wake = WAKES.remove(id);
        if (wake == null) return false;
        wake.send(WakePayload.GONE);
        ServerLevel level = prey.serverLevel();
        double side = Math.atan2(wake.z - prey.getZ(), wake.x - prey.getX());
        for (boolean sandOnly : new boolean[]{true, false}) {
            int tries = 0;
            for (double dist = wake.standoff; dist >= NEAREST_SPAWN && tries < 3; dist -= 12) {
                for (int turn : SPAWN_TURNS) {
                    double angle = side + Math.toRadians(turn);
                    BlockPos at = BlockPos.containing(prey.getX() + Math.cos(angle) * dist, prey.getY(), prey.getZ() + Math.sin(angle) * dist);
                    if (!level.isPositionEntityTicking(at) || sandOnly && !sand(level, at.getX(), at.getZ())) continue;
                    if (!BiomeHelper.isDesertBiome(level, at)) continue;
                    if (WaterGrid.closed(level.dimension().location().toString(), at.getX(), at.getZ())) continue; // never born inside a held canal
                    if (spawn(level, wake.size, at, prey, wake.story)) return true;
                    if (++tries >= 3) break; // refused by the pack, over a colony for instance
                }
            }
        }
        return false;
    }

    private static boolean spawn(ServerLevel level, WormSize size, BlockPos at, ServerPlayer prey, boolean story) {
        WormChainEntity worm = new WormChainEntity(ModEntities.WORM_CHAIN.get(), level);
        int ground = level.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, at.getX(), at.getZ());
        worm.setWormSize(size);
        worm.moveTo(new Vec3(at.getX() + 0.5, ground - 5 * Math.max(1, size.scale), at.getZ() + 0.5));
        worm.setAggroTargetEntity(prey);
        if (story) worm.addTag("dune_story");
        worm.arriveSwimming();
        if (!level.addFreshEntity(worm)) return false;
        worm.playSpawnSound();
        AdvancementTriggerRegistry.SHAI_HULUD.get().trigger(prey);
        LOGGER.info("Worm sign: a {} worm surfaces for {}", size.getSerializedName(), prey.getScoreboardName());
        return true;
    }

    /** The side with the most desert, by the biomes alone where no chunk is loaded. */
    private static double openSide(ServerLevel level, double x, double y, double z, double length) {
        double first = level.random.nextDouble() * Math.PI * 2, best = first;
        int most = -1;
        for (int i = 0; i < 12; i++) {
            double angle = first + i * Math.PI / 6;
            int open = 0;
            for (double d : new double[]{30, 60, 90, 120, length / 2, length}) {
                BlockPos at = BlockPos.containing(x + Math.cos(angle) * d, y, z + Math.sin(angle) * d);
                boolean loaded = SandSink.loaded(level, at.getX() >> 4, at.getZ() >> 4);
                if (loaded ? sand(level, at.getX(), at.getZ()) : BiomeHelper.isDesertBiome(level, at)) open++;
            }
            if (open > most) {
                most = open;
                best = angle;
            }
        }
        return best;
    }

    private static boolean sand(ServerLevel level, int x, int z) {
        int y = level.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, x, z);
        return level.getBlockState(new BlockPos(x, y - 1, z)).is(BlockTags.SAND);
    }

    /** Also used by real worms swimming in, so that the plume does not stop when the entity takes over. */
    public static void send(ServerLevel level, double x, double z, double range, WakePayload payload) {
        for (ServerPlayer player : level.players()) {
            double dx = player.getX() - x, dz = player.getZ() - z;
            if (dx * dx + dz * dz <= range * range) PacketDistributor.sendToPlayer(player, payload);
        }
    }

    @SubscribeEvent
    public static void tick(ServerTickEvent.Post event) {
        for (Iterator<Wake> all = WAKES.values().iterator(); all.hasNext(); ) {
            Wake wake = all.next();
            wake.tick();
            if (wake.age > wake.ticks + FORGOTTEN) giveUp(wake.id); // nobody took it over
            boolean over = wake.fading == 1;
            if ((wake.age - 1) % SEND_EVERY == 0 || over) {
                wake.send(over ? WakePayload.GONE : wake.fading > 0 ? WakePayload.SINKING : WakePayload.RUNNING);
            }
            if (over) all.remove();
        }
    }

    @SubscribeEvent
    public static void stopped(ServerStoppedEvent event) {
        WAKES.clear();
    }
}
