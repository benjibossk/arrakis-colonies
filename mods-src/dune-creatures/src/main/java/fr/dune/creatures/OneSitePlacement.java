package fr.dune.creatures;

import com.mojang.serialization.Codec;
import com.mojang.serialization.MapCodec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import net.minecraft.core.Holder;
import net.minecraft.core.HolderSet;
import net.minecraft.core.QuartPos;
import net.minecraft.core.Vec3i;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.biome.BiomeSource;
import net.minecraft.world.level.chunk.ChunkGenerator;
import net.minecraft.world.level.chunk.ChunkGeneratorStructureState;
import net.minecraft.world.level.levelgen.structure.Structure;
import net.minecraft.world.level.levelgen.structure.StructureSet;
import net.minecraft.world.level.levelgen.structure.placement.RandomSpreadStructurePlacement;
import net.minecraft.world.level.levelgen.structure.placement.RandomSpreadType;
import net.minecraft.world.level.levelgen.structure.placement.StructurePlacementType;

/**
 * One place per world, inside the biomes of its structure. Vanilla rings look 112 blocks around one point only: with a
 * rare biome (the Shield Wall) most worlds would never get the place. Here the whole area around that same point is
 * searched, nearest first. Extends random_spread because /locate knows that kind and the rings, nothing else.
 * The site is worked out when the level loads (DuneCreatures), before any of its chunks is made.
 */
public final class OneSitePlacement extends RandomSpreadStructurePlacement {
    private static final org.slf4j.Logger LOG = com.mojang.logging.LogUtils.getLogger();
    private static final ChunkPos NOWHERE = new ChunkPos(1_000_000, 1_000_000);
    private static final int REACH = 384;   // chunks searched around the aimed point, about 6 km
    private static final int STEP = 2;
    private static final int HALF = 46;     // half the side of the cities, in blocks

    public static final MapCodec<OneSitePlacement> CODEC = RecordCodecBuilder.mapCodec(i -> i.group(
            Codec.intRange(1, 1023).fieldOf("distance").forGetter(p -> p.distance),
            Codec.intRange(0, Integer.MAX_VALUE).fieldOf("salt").forGetter(p -> p.saltValue),
            ClearOfPlacement.Zone.CODEC.listOf().optionalFieldOf("clear_of", List.of()).forGetter(p -> p.clearOf),
            ClearOfPlacement.Ground.CODEC.optionalFieldOf("ground").forGetter(p -> p.ground),
            ClearOfPlacement.Apart.CODEC.optionalFieldOf("apart").forGetter(p -> p.apart)).apply(i, OneSitePlacement::new));

    private final int distance;
    private final int saltValue;
    private final List<ClearOfPlacement.Zone> clearOf;
    private final Optional<ClearOfPlacement.Ground> ground;
    private final Optional<ClearOfPlacement.Apart> apart;
    private volatile ChunkPos site = NOWHERE;
    private long seed;

    public OneSitePlacement(int distance, int salt, List<ClearOfPlacement.Zone> clearOf, Optional<ClearOfPlacement.Ground> ground,
            Optional<ClearOfPlacement.Apart> apart) {
        super(Vec3i.ZERO, FrequencyReductionMethod.DEFAULT, 1.0F, salt, Optional.empty(), 8, 0, RandomSpreadType.LINEAR);
        this.distance = distance;
        this.saltValue = salt;
        this.clearOf = clearOf;
        this.ground = ground;
        this.apart = apart;
    }

    /** Every cell answers with the one site: /locate finds it at once, and no other chunk is ever a candidate. */
    @Override
    public ChunkPos getPotentialStructureChunk(long levelSeed, int x, int z) {
        return levelSeed == seed ? site : NOWHERE;
    }

    synchronized void settle(ServerLevel level, StructureSet set) {
        ChunkGeneratorStructureState state = level.getChunkSource().getGeneratorState();
        long levelSeed = state.getLevelSeed();
        if (site != NOWHERE && seed == levelSeed) {
            return;
        }
        // the places this one stays clear of must stand first (never let two avoid each other)
        settleAsked(level, ClearOfPlacement.asked(clearOf, apart), new HashSet<>());
        // same angle and length as the vanilla rings, drawn from the world seed: the places stay lined up with them
        RandomSource random = RandomSource.create();
        random.setSeed(levelSeed);
        double angle = random.nextDouble() * Math.PI * 2;
        double length = 4 * distance + (random.nextDouble() - 0.5) * distance * 2.5;
        int aimX = (int) Math.round(Math.cos(angle) * length);
        int aimZ = (int) Math.round(Math.sin(angle) * length);

        HolderSet<Biome> biomes = set.structures().get(0).structure().value().biomes();
        BiomeSource source = level.getChunkSource().getGenerator().getBiomeSource();
        ChunkPos rough = null;   // right biome but no level ground: better than no place at all
        for (int ring = 0; ring <= REACH; ring += STEP) {
            ChunkPos best = null;
            long nearest = Long.MAX_VALUE;
            for (int dx = -ring; dx <= ring; dx += STEP) {
                for (int dz = -ring; dz <= ring; dz += STEP) {
                    if (Math.max(Math.abs(dx), Math.abs(dz)) != ring) {
                        continue;
                    }
                    int x = aimX + dx;
                    int z = aimZ + dz;
                    long away = (long) dx * dx + (long) dz * dz;
                    if (away >= nearest || !inside(source, state, biomes, x * 16, z * 16) || !clear(state, x, z) || !builds(level, state, set, x, z)) {
                        continue;
                    }
                    if (rough == null) {
                        rough = new ChunkPos(x, z);
                    }
                    if (ground.isEmpty() || ground.get().suits(state.randomState().router().finalDensity(), state.getLevelSeed(), x, z, x * 16, z * 16)) {
                        best = new ChunkPos(x, z);
                        nearest = away;
                    }
                }
            }
            if (best != null) {
                take(levelSeed, best, set, "level ground");
                ClearOfPlacement.forget(state);
                return;
            }
        }
        take(levelSeed, rough != null ? rough : new ChunkPos(aimX, aimZ), set, rough != null ? "uneven ground" : "NO BIOME IN REACH, will not be built");
        ClearOfPlacement.forget(state);
    }

    /** The single places among these sets, and those that the scattered sets among them ask in turn: their answers depend on them. */
    private static void settleAsked(ServerLevel level, List<ClearOfPlacement.Zone> zones, Set<StructureSet> seen) {
        for (ClearOfPlacement.Zone zone : zones) {
            StructureSet set = zone.set().value();
            if (!zone.here(level.getChunkSource().getGeneratorState()) || !seen.add(set)) {
                continue;
            }
            if (set.placement() instanceof OneSitePlacement other) {
                other.settle(level, set);
            } else if (set.placement() instanceof ClearOfPlacement other) {
                settleAsked(level, other.asked(), seen);
            }
        }
    }

    private void take(long levelSeed, ChunkPos found, StructureSet set, String how) {
        seed = levelSeed;
        site = found;
        LOG.info("[dune] {} stands at {} {} ({})", set.structures().get(0).structure().unwrapKey().map(k -> k.location().toString()).orElse("?"),
                found.getMinBlockX(), found.getMinBlockZ(), how);
    }

    /**
     * The corner of the chunk and eight points around it: a jigsaw start turns one of four ways around that corner and
     * vanilla reads the biome at the middle of the turned piece, so all four ways have to stand in the right biome.
     */
    private static boolean inside(BiomeSource source, ChunkGeneratorStructureState state, HolderSet<Biome> biomes, int x, int z) {
        for (int dx = 0; dx <= 2; dx++) {
            for (int dz = 0; dz <= 2; dz++) {
                // 0, -HALF, +HALF: the corner first, it rules out most places at once
                int px = x + (dx == 2 ? HALF : -dx * HALF);
                int pz = z + (dz == 2 ? HALF : -dz * HALF);
                Holder<Biome> biome = source.getNoiseBiome(QuartPos.fromBlock(px), QuartPos.fromBlock(64), QuartPos.fromBlock(pz), state.randomState().sampler());
                if (!biomes.contains(biome)) {
                    return false;
                }
            }
        }
        return true;
    }

    /** The very question the game will ask when it makes that chunk, so that a chosen site is always built. */
    private static boolean builds(ServerLevel level, ChunkGeneratorStructureState state, StructureSet set, int x, int z) {
        ChunkGenerator generator = level.getChunkSource().getGenerator();
        Structure structure = set.structures().get(0).structure().value();
        return structure.findValidGenerationPoint(new Structure.GenerationContext(level.registryAccess(), generator, generator.getBiomeSource(),
                state.randomState(), level.getStructureManager(), state.getLevelSeed(), new ChunkPos(x, z), level, structure.biomes()::contains)).isPresent();
    }

    private boolean clear(ChunkGeneratorStructureState state, int x, int z) {
        for (ClearOfPlacement.Zone zone : clearOf) {
            if (zone.here(state) && state.hasStructureChunkInRange(zone.set(), x, z, zone.chunks())) {
                return false;
            }
        }
        return apart.isEmpty() || apart.get().holds(state, x, z);
    }

    @Override
    public StructurePlacementType<?> type() {
        return DuneCreatures.ONE_SITE.get();
    }
}
