package fr.dune.worms.client;

import fr.dune.worms.entity.IK.worm.WormSegment;
import fr.dune.worms.network.ShakePayload;
import fr.dune.worms.network.WakePayload;
import fr.dune.worms.sound.ModSounds;
import java.util.HashMap;
import java.util.Map;
import net.minecraft.client.Minecraft;
import net.minecraft.client.ParticleStatus;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.particle.Particle;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.BlockParticleOption;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.sounds.SoundSource;
import net.minecraft.tags.BlockTags;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.status.ChunkStatus;
import net.minecraft.world.level.levelgen.Heightmap;

/**
 * The crest and the plume of the worms that swim in from afar, with the rumble and the tremor that grow as they come.
 * Beyond the render distance the fog would hide them: they are drawn on the horizon, in the right direction, smaller.
 */
public final class DistantWakes {
    private static final int FORGET = 40;
    private static final double HEARD = 700, FELT = 450, CLOSE = 60;
    /** A plume drawn on the horizon is never smaller than this share of its size. */
    private static final double SMALLEST = 0.4;
    private static final Map<Integer, Wake> WAKES = new HashMap<>();

    private DistantWakes() {
    }

    private static final class Wake {
        double x, y, z, vx, vz;
        float scale;
        boolean sinking;
        int silence, rumble, tremor;
    }

    public static void receive(WakePayload data) {
        if (data.state() == WakePayload.GONE) {
            WAKES.remove(data.id());
            return;
        }
        Wake wake = WAKES.computeIfAbsent(data.id(), id -> new Wake());
        wake.x = data.x();
        wake.y = data.y();
        wake.z = data.z();
        wake.vx = data.vx();
        wake.vz = data.vz();
        wake.scale = data.scale();
        wake.sinking = data.state() == WakePayload.SINKING;
        wake.silence = 0;
    }

    static void clear() {
        WAKES.clear();
    }

    static void tick() {
        Minecraft minecraft = Minecraft.getInstance();
        if (WAKES.isEmpty() || minecraft.isPaused()) return;
        LocalPlayer player = minecraft.player;
        if (player == null || minecraft.level == null) return;
        WAKES.values().removeIf(wake -> ++wake.silence > FORGET);
        for (Wake wake : WAKES.values()) {
            wake.x += wake.vx;
            wake.z += wake.vz;
            draw(minecraft, minecraft.level, player, wake);
            if (!wake.sinking) feel(minecraft.level, player, wake);
        }
    }

    private static void draw(Minecraft minecraft, ClientLevel level, LocalPlayer player, Wake wake) {
        ParticleStatus amount = minecraft.options.particles().get();
        int every = (amount == ParticleStatus.ALL ? 1 : amount == ParticleStatus.DECREASED ? 2 : 4) * (wake.sinking ? 3 : 1);
        if (level.getGameTime() % every != 0) return;
        RandomSource random = level.random;
        double dx = wake.x - player.getX(), dz = wake.z - player.getZ(), dist = Math.max(1, Math.hypot(dx, dz));
        double horizon = minecraft.options.getEffectiveRenderDistance() * 16 * 0.85;
        double shrink = dist <= horizon ? 1 : Math.max(SMALLEST, horizon / dist);
        double size = Math.max(0.7, wake.scale) * shrink;
        double x = wake.x, z = wake.z;
        if (dist > horizon) {
            x = player.getX() + dx / dist * horizon;
            z = player.getZ() + dz / dist * horizon;
        }
        BlockState ground = ground(level, x, z);
        // under a rock or a village the worm is deep: nothing shows. Beyond the chunks, nobody can tell
        if (ground != null && !ground.is(BlockTags.SAND)) return;
        double y = ground == null ? wake.y : level.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, Mth.floor(x), Mth.floor(z));

        double speed = Math.max(0.001, Math.hypot(wake.vx, wake.vz)), wayX = wake.vx / speed, wayZ = wake.vz / speed;
        // the plume: large puffs behind the head, that rise and stay
        double behind = random.nextDouble() * 12 * size;
        puff(minecraft, x - wayX * behind + spread(random, 3 * size), y + random.nextDouble() * 2 * size, z - wayZ * behind + spread(random, 3 * size),
                0.10 * size, (float) (1.3 * size), random);
        if (dist > horizon) return;
        // the crest: a bow wave of sand, the further aside the further back
        BlockParticleOption sand = new BlockParticleOption(ParticleTypes.DUST_PILLAR, ground == null ? Blocks.SAND.defaultBlockState() : ground);
        for (int i = -3; i <= 3; i++) {
            double ahead = (6 - 2.5 * Math.abs(i)) * size, aside = 2.2 * i * size;
            level.addParticle(sand, true, x + wayX * ahead - wayZ * aside + spread(random, size), y + 0.2, z + wayZ * ahead + wayX * aside + spread(random, size),
                    0, 0.25 + 0.2 * random.nextDouble(), 0);
        }
    }

    private static void puff(Minecraft minecraft, double x, double y, double z, double rise, float scale, RandomSource random) {
        Particle puff = minecraft.particleEngine.createParticle(ParticleTypes.CAMPFIRE_SIGNAL_SMOKE, x, y, z, 0, rise, 0);
        if (puff == null) return;
        float shade = 0.88f + 0.12f * random.nextFloat();
        puff.setColor(0.86f * shade, 0.70f * shade, 0.46f * shade);
        puff.scale(scale);
        puff.setLifetime(80 + random.nextInt(30));
    }

    /** The rumble comes from the side of the worm; the tremor is only felt with the feet, or the skids, near the sand. */
    private static void feel(ClientLevel level, LocalPlayer player, Wake wake) {
        double dx = wake.x - player.getX(), dz = wake.z - player.getZ(), dist = Math.max(1, Math.hypot(dx, dz));
        float near = (float) Mth.clamp(1 - (dist - CLOSE) / (HEARD - CLOSE), 0, 1);
        if (near > 0 && --wake.rumble <= 0) {
            wake.rumble = (int) Mth.lerp(near, 140, 45);
            double at = Math.min(dist, 12);
            level.playLocalSound(player.getX() + dx / dist * at, player.getY(), player.getZ() + dz / dist * at, ModSounds.WORM_BURROW.get(),
                    SoundSource.HOSTILE, 0.25f + 1.25f * near * near, 0.55f + 0.2f * near, false);
        }
        if (dist > FELT || --wake.tremor > 0 || player.getVehicle() instanceof WormSegment) return;
        wake.tremor = 30;
        if (player.getY() > level.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, player.getBlockX(), player.getBlockZ()) + 4) return;
        float strength = (float) Mth.clamp(1 - (dist - CLOSE) / (FELT - CLOSE), 0, 1);
        ScreenShake.add(new ShakePayload(40, 0.12f + 0.33f * strength, true));
    }

    private static double spread(RandomSource random, double size) {
        return (random.nextDouble() * 2 - 1) * size;
    }

    /** What the surface is made of there; null when the client has no chunk. */
    private static BlockState ground(ClientLevel level, double x, double z) {
        int bx = Mth.floor(x), bz = Mth.floor(z);
        if (level.getChunkSource().getChunk(bx >> 4, bz >> 4, ChunkStatus.FULL, false) == null) return null;
        return level.getBlockState(new BlockPos(bx, level.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, bx, bz) - 1, bz));
    }
}
