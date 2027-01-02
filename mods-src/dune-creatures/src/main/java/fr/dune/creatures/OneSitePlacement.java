package fr.dune.creatures;

import com.mojang.serialization.Codec;
import com.mojang.serialization.MapCodec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Predicate;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Holder;
import net.minecraft.core.HolderSet;
import net.minecraft.core.QuartPos;
import net.minecraft.core.Vec3i;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.block.Rotation;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.biome.BiomeSource;
import net.minecraft.world.level.chunk.ChunkGenerator;
import net.minecraft.world.level.chunk.ChunkGeneratorStructureState;
import net.minecraft.world.level.levelgen.DensityFunction;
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
            ClearOfPlacement.Apart.CODEC.optionalFieldOf("apart").forGetter(p -> p.apart),
            Around.CODEC.optionalFieldOf("around").forGetter(p -> p.around)).apply(i, OneSitePlacement::new));

    /**
     * "around": the place belongs to a town that grows at a set distance of the landing field (0, 0). Every chunk whose town ground
     * (x1, z1, x2, z2 from the corner chunk, as saved, turned with the place) has its middle "from" to "to" blocks away is measured,
     * and the one that asks for the least digging wins, water being the worst ground. See search() for the seeds
     * with no fair ground there. Without an answer: the usual search.
     */
    public record Around(int from, int to, List<Integer> area, Optional<List<Integer>> middle) {
        static final Codec<Around> CODEC = RecordCodecBuilder.create(i -> i.group(
                Codec.intRange(0, 2000).fieldOf("from").forGetter(Around::from),
                Codec.intRange(1, 2000).fieldOf("to").forGetter(Around::to),
                Codec.intRange(-511, 511).listOf(4, 4).fieldOf("area").forGetter(Around::area),
                Codec.intRange(-511, 511).listOf(2, 2).optionalFieldOf("middle").forGetter(Around::middle)).apply(i, Around::new));
    }

    record Site(ChunkPos chunk, double digging) {}

    record Found(Site site, boolean firm) {}

    private static final double FAIR = 9;      // blocks to dig on average (water counted) above which a farther ground is looked for

    private static final int SEA = 62;         // the highest block of a sea bed that is still under water

    private final int distance;
    private final int saltValue;
    private final List<ClearOfPlacement.Zone> clearOf;
    private final Optional<ClearOfPlacement.Ground> ground;
    private final Optional<ClearOfPlacement.Apart> apart;
    private final Optional<Around> around;
    private volatile ChunkPos site = NOWHERE;
    private long seed;

    public OneSitePlacement(int distance, int salt, List<ClearOfPlacement.Zone> clearOf, Optional<ClearOfPlacement.Ground> ground,
            Optional<ClearOfPlacement.Apart> apart, Optional<Around> around) {
        super(Vec3i.ZERO, FrequencyReductionMethod.DEFAULT, 1.0F, salt, Optional.empty(), 8, 0, RandomSpreadType.LINEAR);
        this.distance = distance;
        this.saltValue = salt;
        this.clearOf = clearOf;
        this.ground = ground;
        this.apart = apart;
        this.around = around;
    }

    /** Every cell answers with the one site: /locate finds it at once, and no other chunk is ever a candidate. */
    @Override
    public ChunkPos getPotentialStructureChunk(long levelSeed, int x, int z) {
        return levelSeed == seed ? site : NOWHERE;
    }

    /** A town site answers with the middle of its place, whichever way it turned: that is where /locate and the scripts send people. */
    @Override
    public BlockPos getLocatePos(ChunkPos chunk) {
        // "middle", written like the area: the castle of the town, not its market
        Optional<List<Integer>> middle = around.flatMap(Around::middle);
        if (middle.isPresent()) {
            return ClearOfPlacement.Footprint.turned(ClearOfPlacement.Footprint.rotation(seed, chunk.x, chunk.z), middle.get().get(0), middle.get().get(1))
                    .offset(chunk.getMinBlockX(), 0, chunk.getMinBlockZ());
        }
        return around.flatMap(town -> ground).flatMap(ClearOfPlacement.Ground::footprint).map(place -> place.middle(seed, chunk.x, chunk.z))
                .orElseGet(() -> super.getLocatePos(chunk));
    }

    synchronized void settle(ServerLevel level, StructureSet set) {
        ChunkGeneratorStructureState state = level.getChunkSource().getGeneratorState();
        long levelSeed = state.getLevelSeed();
        if (site != NOWHERE && seed == levelSeed) {
            return;
        }
        long began = System.nanoTime();
        // the places this one stays clear of must stand first (never let two avoid each other)
        settleAsked(level, ClearOfPlacement.asked(clearOf, apart), new HashSet<>());
        if (around.isPresent() && settleAround(level, state, set, around.get())) {
            LOG.info("[dune] site found in {} ms", (System.nanoTime() - began) / 1_000_000);
            ClearOfPlacement.forget(state);
            return;
        }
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

    private boolean settleAround(ServerLevel level, ChunkGeneratorStructureState state, StructureSet set, Around town) {
        DensityFunction density = state.randomState().router().finalDensity();
        long levelSeed = state.getLevelSeed();
        Found found = search(density, levelSeed, town,
                it -> ground.isEmpty() || ground.get().suits(density, levelSeed, it.x, it.z, it.x * 16, it.z * 16),
                it -> clear(state, it.x, it.z) && builds(level, state, set, it.x, it.z));
        if (found == null) {
            return false;
        }
        take(levelSeed, found.site().chunk(), set, found.firm()
                ? "town ground, " + Math.round(found.site().digging() * 10) / 10.0 + " blocks to dig on average" : "town ground, uneven");
        return true;
    }

    /**
     * The easiest ground whose corner suits the place itself. On some seeds the whole ring is sea or cliffs: it is then widened
     * outwards, 200 blocks at a time, as long as nothing fair was met.
     */
    static Found search(DensityFunction density, long levelSeed, Around town, Predicate<ChunkPos> firm, Predicate<ChunkPos> allowed) {
        Site best = null;
        Site rough = null;
        Map<Long, Integer> read = new ConcurrentHashMap<>();
        for (int wider = 0; wider <= 400 && (best == null || best.digging() > FAIR); wider += 200) {
            Around ring = wider == 0 ? town : new Around(town.to() + wider - 200, town.to() + wider, town.area(), town.middle());
            for (Site it : measured(density, levelSeed, ring, read)) {
                if (best != null && it.digging() >= best.digging()) {
                    break;
                }
                boolean good = firm.test(it.chunk());
                if (!good && rough != null || !allowed.test(it.chunk())) {
                    continue;
                }
                if (good) {
                    best = it;
                    break;
                }
                rough = it;
            }
        }
        return best != null ? new Found(best, true) : rough != null ? new Found(rough, false) : null;
    }

    /** One point of the ground of a town every 16 blocks, in step with the chunks: turned towns read the same columns. */
    static List<BlockPos> grid(List<Integer> area) {
        List<BlockPos> points = new ArrayList<>();
        for (int x = Math.ceilDiv(area.get(0), 16) * 16; x <= area.get(2); x += 16) {
            for (int z = Math.ceilDiv(area.get(1), 16) * 16; z <= area.get(3); z += 16) {
                points.add(new BlockPos(x, 0, z));
            }
        }
        return points;
    }

    /**
     * The chunks at the right distance, the least digging first. A column of ground is read once, every 16 blocks (turned towns share
     * them), row by row on all the processor cores: the level is still loading and has nothing else to do.
     */
    private static List<Site> measured(DensityFunction density, long levelSeed, Around town, Map<Long, Integer> read) {
        int x1 = town.area().get(0);
        int z1 = town.area().get(1);
        int x2 = town.area().get(2);
        int z2 = town.area().get(3);
        int reach = (town.to() + Math.max(Math.max(-x1, x2), Math.max(-z1, z2))) / 16 + 1;
        List<BlockPos> grid = grid(town.area());
        Map<ChunkPos, long[]> grounds = new HashMap<>();
        Map<Integer, Set<Integer>> rows = new HashMap<>();
        for (int x = -reach; x <= reach; x++) {
            for (int z = -reach; z <= reach; z++) {
                Rotation turn = ClearOfPlacement.Footprint.rotation(levelSeed, x, z);
                BlockPos middle = ClearOfPlacement.Footprint.turned(turn, (x1 + x2) / 2, (z1 + z2) / 2);
                double away = Math.hypot(x * 16 + middle.getX(), z * 16 + middle.getZ());
                if (away < town.from() || away > town.to()) {
                    continue;
                }
                long[] columns = new long[grid.size()];
                int n = 0;
                for (BlockPos point : grid) {
                    BlockPos at = ClearOfPlacement.Footprint.turned(turn, point.getX(), point.getZ()).offset(x * 16, 0, z * 16);
                    columns[n++] = at.asLong();
                    if (!read.containsKey(at.asLong())) {
                        rows.computeIfAbsent(at.getZ(), k -> new TreeSet<>()).add(at.getX());
                    }
                }
                grounds.put(new ChunkPos(x, z), columns);
            }
        }
        rows.entrySet().parallelStream().forEach(row -> {
            int last = 64;
            for (int x : row.getValue()) {
                last = ClearOfPlacement.Footprint.surface(density, x, row.getKey(), last);
                read.put(BlockPos.asLong(x, 0, row.getKey()), last);
            }
        });
        List<Site> sites = new ArrayList<>();
        grounds.forEach((chunk, columns) -> {
            int[] heights = Arrays.stream(columns).mapToInt(read::get).sorted().toArray();
            int street = Math.max(heights[heights.length / 2], SEA + 1);
            double digging = 0;
            int wet = 0;
            for (int y : heights) {
                digging += Math.abs(y - street);
                wet += y < SEA ? 1 : 0;
            }
            // a town half in the sea would be a pier: each hundredth of water counts for 0.4 block of digging everywhere
            sites.add(new Site(chunk, (digging + 40.0 * wet) / heights.length));
        });
        // equal grounds: always the same one, whatever the order they were read in
        sites.sort(Comparator.comparingDouble(Site::digging).thenComparingLong(it -> it.chunk().toLong()));
        return sites;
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
