package fr.dune.worms.helper;

import com.mojang.logging.LogUtils;
import fr.dune.worms.DuneWorms;
import fr.dune.worms.config.ServerConfigs;
import fr.dune.worms.entity.IK.worm.WormSegment;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Iterator;
import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.core.HolderLookup;
import net.minecraft.core.particles.BlockParticleOption;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.core.registries.Registries;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.ListTag;
import net.minecraft.nbt.NbtUtils;
import net.minecraft.nbt.Tag;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.tags.TagKey;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.level.GameRules;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.saveddata.SavedData;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import org.slf4j.Logger;

/**
 * The funnel a worm opens in the sand just before it strikes: the sand really goes down, drags what stands on it to
 * the middle, then fills up again. Only bare natural sand is touched: anything else on the spot, a structure or a
 * protected chunk cancels the whole funnel. What was removed is saved with the world, so a restart fills it up too.
 */
public class SandSink extends SavedData {
    /** Lets the pack refuse a chunk (claims, colonies). It is asked for every chunk the funnel touches. */
    @FunctionalInterface
    public interface Guard {
        boolean allows(ServerLevel level, int chunkX, int chunkZ);
    }

    private static final TagKey<Block> SINKS = TagKey.create(Registries.BLOCK, ResourceLocation.fromNamespaceAndPath(DuneWorms.MODID, "sinks"));
    /** Natural blocks that stay where they are without cancelling the funnel, such as spice. */
    private static final TagKey<Block> IGNORED = TagKey.create(Registries.BLOCK, ResourceLocation.fromNamespaceAndPath(DuneWorms.MODID, "sinks_around"));
    private static final String NAME = DuneWorms.MODID + "_sand";
    private static final int FLAGS = Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE;
    private static final int MARGIN = 4;
    private static final int MAX_FUNNELS = 6;
    private static final int OPEN_TICKS = 20;
    private static final int HOLD_TICKS = 400;
    private static final int BLOCKS_PER_TICK = 80;
    private static final int REFILL_PER_TICK = 2;
    private static final Logger LOGGER = LogUtils.getLogger();
    private static Guard guard;

    private final List<Funnel> funnels = new ArrayList<>();

    private record Grain(BlockPos pos, BlockState state) {
    }

    private static final class Funnel {
        BlockPos centre;
        int radius;
        int age;
        /** Still to remove, the last one first. */
        final List<Grain> toDig = new ArrayList<>();
        /** Removed, to put back the last one first: the bottom fills up before the top. */
        final List<Grain> removed = new ArrayList<>();
    }

    public static void setGuard(Guard newGuard) {
        guard = newGuard;
    }

    public static SandSink get(ServerLevel level) {
        return level.getDataStorage().computeIfAbsent(new Factory<>(SandSink::new, SandSink::load), NAME);
    }

    /** Opens a funnel under this point, unless something there must not move. */
    public boolean open(ServerLevel level, Vec3 pos, float scale) {
        if (!ServerConfigs.SAND_FUNNELS.get() || !level.getGameRules().getBoolean(GameRules.RULE_MOBGRIEFING)) return false;
        int radius = Math.round(3.5f + 3.5f * scale), depth = Math.round(1.5f + 2f * scale);
        int cx = BlockPos.containing(pos).getX(), cz = BlockPos.containing(pos).getZ();
        if (funnels.stream().filter(f -> f.age < HOLD_TICKS).count() >= MAX_FUNNELS) return false;
        for (Funnel other : funnels) {
            double min = other.radius + radius;
            if (other.centre.distToCenterSqr(cx, other.centre.getY(), cz) < min * min) return false;
        }
        int reach = radius + MARGIN;
        if (!allowed(level, cx, cz, reach)) return false;

        Funnel funnel = new Funnel();
        funnel.radius = radius;
        funnel.centre = new BlockPos(cx, level.getHeight(Heightmap.Types.WORLD_SURFACE, cx, cz) - 1, cz);
        // the target may stand on a bridge or in a cave: only the ground right under it opens
        if (Math.abs(funnel.centre.getY() - pos.y) > 6) return false;
        for (int x = cx - reach; x <= cx + reach; x++) {
            for (int z = cz - reach; z <= cz + reach; z++) {
                double dist = Math.sqrt((x - cx) * (x - cx) + (z - cz) * (z - cz));
                if (dist > reach) continue;
                BlockPos top = new BlockPos(x, level.getHeight(Heightmap.Types.WORLD_SURFACE, x, z) - 1, z);
                BlockState state = level.getBlockState(top);
                if (!state.is(SINKS)) {
                    if (state.is(IGNORED) || state.canBeReplaced() && state.getFluidState().isEmpty()) continue;
                    return false;
                }
                if (dist > radius) continue;
                double t = 1 - dist / (radius + 0.5);
                int down = (int) Math.round(depth * t * (2 - t) + level.random.nextDouble() * 0.6 - 0.3);
                for (int i = 0; i < down; i++) {
                    BlockPos at = top.below(i);
                    BlockState sand = level.getBlockState(at);
                    // two full blocks stay below the hole, so that it never opens a cave or a buried room
                    if (!sand.is(SINKS) || !full(level, at.below()) || !full(level, at.below(2))) break;
                    funnel.toDig.add(new Grain(at, sand));
                }
            }
        }
        if (funnel.toDig.size() < 12) return false;
        // from the middle outwards, and each column from its top
        Vec3 middle = Vec3.atCenterOf(funnel.centre);
        funnel.toDig.sort(Comparator.comparingDouble((Grain g) ->
                Math.hypot(g.pos.getX() + 0.5 - middle.x, g.pos.getZ() + 0.5 - middle.z) + 2.5 * (funnel.centre.getY() + 8 - g.pos.getY())).reversed());
        funnels.add(funnel);
        setDirty();
        return true;
    }

    /** hasChunk says yes before the chunk exists, and the next read then blocks the server. */
    public static boolean loaded(ServerLevel level, int chunkX, int chunkZ) {
        return level.getChunkSource().getChunkNow(chunkX, chunkZ) != null;
    }

    public static boolean isSand(BlockState state) {
        return state.is(SINKS) || state.is(IGNORED);
    }

    private static boolean full(ServerLevel level, BlockPos pos) {
        return level.getBlockState(pos).isCollisionShapeFullBlock(level, pos);
    }

    private static boolean allowed(ServerLevel level, int cx, int cz, int reach) {
        for (int x = cx - reach >> 4; x <= cx + reach >> 4; x++) {
            for (int z = cz - reach >> 4; z <= cz + reach >> 4; z++) {
                if (!loaded(level, x, z)) return false;
                if (guard == null) continue;
                try {
                    if (!guard.allows(level, x, z)) return false;
                } catch (RuntimeException e) {
                    LOGGER.error("The sand guard failed: funnels stay closed", e);
                    return false;
                }
            }
        }
        for (int x = cx - reach; x <= cx + reach; x += reach) {
            for (int z = cz - reach; z <= cz + reach; z += reach) {
                BlockPos at = new BlockPos(x, level.getHeight(Heightmap.Types.WORLD_SURFACE, x, z) - 1, z);
                if (level.structureManager().hasAnyStructureAt(at)) return false;
            }
        }
        return true;
    }

    public void tick(ServerLevel level) {
        if (funnels.isEmpty()) return;
        for (Iterator<Funnel> it = funnels.iterator(); it.hasNext(); ) {
            Funnel funnel = it.next();
            if (!loaded(level, funnel.centre.getX() >> 4, funnel.centre.getZ() >> 4)) continue;
            funnel.age++;
            if (!funnel.toDig.isEmpty()) dig(level, funnel);
            if (funnel.age < 60) drag(level, funnel);
            if (funnel.toDig.isEmpty() && funnel.age > HOLD_TICKS) {
                refill(level, funnel);
                if (funnel.removed.isEmpty()) it.remove();
            }
        }
        setDirty();
    }

    private static void dig(ServerLevel level, Funnel funnel) {
        int left = OPEN_TICKS - funnel.age;
        int count = Math.min(BLOCKS_PER_TICK, left <= 0 ? funnel.toDig.size() : Math.max(4, funnel.toDig.size() / left));
        for (int i = 0; i < count && !funnel.toDig.isEmpty(); i++) {
            Grain grain = funnel.toDig.removeLast();
            if (!loaded(level, grain.pos.getX() >> 4, grain.pos.getZ() >> 4) || level.getBlockState(grain.pos) != grain.state) continue;
            level.setBlock(grain.pos, Blocks.AIR.defaultBlockState(), FLAGS);
            funnel.removed.add(grain);
            if (i % 3 == 0) slide(level, funnel, grain);
        }
    }

    /** Sand thrown towards the middle, where a block has just gone. */
    private static void slide(ServerLevel level, Funnel funnel, Grain grain) {
        Vec3 from = Vec3.atCenterOf(grain.pos), way = Vec3.atCenterOf(funnel.centre).subtract(from).multiply(0.25, 0, 0.25);
        // a count of 0 turns the offset into a direction
        level.sendParticles(new BlockParticleOption(ParticleTypes.BLOCK, grain.state), from.x, from.y + 0.6, from.z, 0, way.x, 0.1, way.z, 1);
        level.sendParticles(new BlockParticleOption(ParticleTypes.FALLING_DUST, grain.state), from.x, from.y + 0.4, from.z, 2, 0.4, 0.2, 0.4, 0);
    }

    /** What stands on the funnel slides to the middle: a runner gets out, a walker hardly does. */
    private static void drag(ServerLevel level, Funnel funnel) {
        Vec3 middle = Vec3.atBottomCenterOf(funnel.centre);
        AABB box = new AABB(funnel.centre).inflate(funnel.radius, 7, funnel.radius);
        for (Entity entity : level.getEntities((Entity) null, box, SandSink::draggable)) {
            Vec3 way = middle.subtract(entity.position()).multiply(1, 0, 1);
            double dist = way.length();
            if (dist > funnel.radius || dist < 0.7) continue;
            entity.setDeltaMovement(entity.getDeltaMovement().add(way.scale(0.045 / dist)));
            entity.hurtMarked = true;
        }
    }

    private static boolean draggable(Entity entity) {
        if (!entity.onGround() || entity.isPassenger()) return false;
        if (entity instanceof ServerPlayer player) return !player.isCreative() && !player.isSpectator();
        return entity instanceof ItemEntity || entity instanceof LivingEntity;
    }

    private static void refill(ServerLevel level, Funnel funnel) {
        for (int i = 0; i < REFILL_PER_TICK && !funnel.removed.isEmpty(); i++) {
            Grain grain = funnel.removed.getLast();
            if (!loaded(level, grain.pos.getX() >> 4, grain.pos.getZ() >> 4)) return;
            funnel.removed.removeLast();
            BlockState now = level.getBlockState(grain.pos);
            if (!now.isAir() || !full(level, grain.pos.below())) continue;
            level.setBlock(grain.pos, grain.state, FLAGS);
            // nobody gets buried: the sand carries up whoever is still in the hole
            for (Entity entity : level.getEntities((Entity) null, new AABB(grain.pos), SandSink::carried)) {
                entity.teleportTo(entity.getX(), grain.pos.getY() + 1, entity.getZ());
            }
        }
    }

    private static boolean carried(Entity entity) {
        return !entity.isPassenger() && !entity.isSpectator() && !(entity instanceof WormSegment)
                && (entity instanceof LivingEntity || entity instanceof ItemEntity || entity.canBeCollidedWith());
    }

    public int count() {
        return funnels.size();
    }

    private static SandSink load(CompoundTag tag, HolderLookup.Provider registries) {
        SandSink sink = new SandSink();
        for (Tag entry : tag.getList("funnels", Tag.TAG_COMPOUND)) {
            CompoundTag data = (CompoundTag) entry;
            Funnel funnel = new Funnel();
            funnel.centre = BlockPos.of(data.getLong("centre"));
            funnel.radius = data.getInt("radius");
            funnel.age = HOLD_TICKS;
            for (Tag grain : data.getList("sand", Tag.TAG_COMPOUND)) {
                CompoundTag g = (CompoundTag) grain;
                funnel.removed.add(new Grain(BlockPos.of(g.getLong("pos")),
                        NbtUtils.readBlockState(registries.lookupOrThrow(Registries.BLOCK), g.getCompound("state"))));
            }
            sink.funnels.add(funnel);
        }
        return sink;
    }

    @Override
    public CompoundTag save(CompoundTag tag, HolderLookup.Provider registries) {
        ListTag list = new ListTag();
        for (Funnel funnel : funnels) {
            CompoundTag data = new CompoundTag();
            data.putLong("centre", funnel.centre.asLong());
            data.putInt("radius", funnel.radius);
            ListTag sand = new ListTag();
            for (Grain grain : funnel.removed) {
                CompoundTag g = new CompoundTag();
                g.putLong("pos", grain.pos.asLong());
                g.put("state", NbtUtils.writeBlockState(grain.state));
                sand.add(g);
            }
            data.put("sand", sand);
            list.add(data);
        }
        tag.put("funnels", list);
        return tag;
    }
}
