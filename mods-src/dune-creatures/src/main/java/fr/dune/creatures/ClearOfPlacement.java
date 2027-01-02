package fr.dune.creatures;

import com.mojang.serialization.Codec;
import com.mojang.serialization.MapCodec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.WeakHashMap;
import java.util.concurrent.ConcurrentHashMap;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Holder;
import net.minecraft.core.QuartPos;
import net.minecraft.core.Vec3i;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.RegistryFileCodec;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.chunk.ChunkGeneratorStructureState;
import net.minecraft.world.level.block.Mirror;
import net.minecraft.world.level.block.Rotation;
import net.minecraft.world.level.levelgen.DensityFunction;
import net.minecraft.world.level.levelgen.LegacyRandomSource;
import net.minecraft.world.level.levelgen.WorldgenRandom;
import net.minecraft.world.level.levelgen.structure.StructureSet;
import net.minecraft.world.level.levelgen.structure.placement.RandomSpreadStructurePlacement;
import net.minecraft.world.level.levelgen.structure.placement.RandomSpreadType;
import net.minecraft.world.level.levelgen.structure.placement.StructurePlacementType;
import net.minecraft.world.level.levelgen.structure.templatesystem.StructureTemplate;

/**
 * minecraft:random_spread that stays clear of several other structure sets. The vanilla exclusion zone takes only
 * one, not enough for a planet with two cities, villages and forts. Two sets must never avoid each other: endless loop.
 * With "ground", the place also has to be level and dry: the terrain is read from the density function before it exists.
 */
public final class ClearOfPlacement extends RandomSpreadStructurePlacement {
    /**
     * "box" (x1, z1, x2, z2 from the corner chunk, as saved) is for places far longer than wide: the set is then only refused
     * where that box, turned as its own start is, comes within "chunks" of the part this place stands on (its footprint),
     * not wherever one of its starts lies in a square round ours.
     */
    public record Zone(Holder<StructureSet> set, int chunks, List<Integer> box) {
        static final Codec<Zone> CODEC = RecordCodecBuilder.create(i -> i.group(
                RegistryFileCodec.create(Registries.STRUCTURE_SET, StructureSet.DIRECT_CODEC, false).fieldOf("set").forGetter(Zone::set),
                Codec.intRange(1, 16).fieldOf("chunks").forGetter(Zone::chunks),
                Codec.intRange(-511, 511).listOf(4, 4).optionalFieldOf("box", List.of()).forGetter(Zone::box)).apply(i, Zone::new));
        private static final Map<ChunkGeneratorStructureState, Set<Holder<StructureSet>>> WORLDS = Collections.synchronizedMap(new WeakHashMap<>());

        /**
         * Whether this set can stand in that world at all. A set may live on two planets and name places of both: without this,
         * the places of one planet were given their site on the map of the other, where their biome does not exist.
         */
        boolean here(ChunkGeneratorStructureState state) {
            return WORLDS.computeIfAbsent(state, s -> Set.copyOf(s.possibleStructureSets())).contains(set);
        }
    }

    /**
     * "apart": the places this one may not run into. "area" (x1, z1, x2, z2 from the corner chunk, as saved) is all this place covers,
     * "from" the other sets with all theirs do ("box"); both are turned as their starts are, so only a real meeting refuses the
     * place. Written by tools/keep_apart.py alone, next to the distances kept by hand in "clear_of".
     */
    public record Apart(List<Integer> area, List<Zone> from) {
        static final Codec<Apart> CODEC = RecordCodecBuilder.create(i -> i.group(
                Codec.intRange(-511, 511).listOf(4, 4).fieldOf("area").forGetter(Apart::area),
                Zone.CODEC.listOf().fieldOf("from").forGetter(Apart::from)).apply(i, Apart::new));

        public Apart {
            if (from.stream().anyMatch(zone -> zone.box().isEmpty())) {
                throw new IllegalArgumentException("Every set of \"from\" needs its box");
            }
        }

        boolean holds(ChunkGeneratorStructureState state, int chunkX, int chunkZ) {
            int[] mine = Footprint.area(state.getLevelSeed(), chunkX, chunkZ, area.get(0), area.get(1), area.get(2), area.get(3));
            return from.stream().noneMatch(zone -> zone.here(state) && Footprint.meets(mine, zone, state));
        }
    }

    /** Ground heights at the centre, the corners and the sides of a square: none under "min_y", "max_rise" blocks apart at most. */
    public record Ground(int radius, int maxRise, int minY, Optional<Footprint> footprint) {
        static final Codec<Ground> CODEC = RecordCodecBuilder.create(i -> i.group(
                Codec.intRange(1, 64).fieldOf("radius").forGetter(Ground::radius),
                Codec.intRange(0, 256).fieldOf("max_rise").forGetter(Ground::maxRise),
                Codec.INT.optionalFieldOf("min_y", -64).forGetter(Ground::minY),
                Footprint.CODEC.optionalFieldOf("footprint").forGetter(Ground::footprint)).apply(i, Ground::new));

        /** Whether the piece started in this chunk has the ground it wants. Without a footprint: the square round the anchor. */
        boolean suits(DensityFunction density, long seed, int chunkX, int chunkZ, int anchorX, int anchorZ) {
            return footprint.isEmpty() ? suits(density, anchorX, anchorZ)
                    : footprint.get().suits(density, seed, chunkX, chunkZ, maxRise, minY);
        }

        private boolean suits(DensityFunction density, int x, int z) {
            int low = Integer.MAX_VALUE;
            int high = Integer.MIN_VALUE;
            for (int dx = -1; dx <= 1; dx++) {
                for (int dz = -1; dz <= 1; dz++) {
                    int y = height(density, x + dx * radius, z + dz * radius);
                    low = Math.min(low, y);
                    high = Math.max(high, y);
                    if (low < minY || high - low > maxRise) {
                        return false;
                    }
                }
            }
            return true;
        }

        private static int height(DensityFunction density, int x, int z) {
            for (int y = 256; y > -64; y -= 4) {
                if (density.compute(new DensityFunction.SinglePointContext(x, y, z)) > 0) {
                    return y;
                }
            }
            return -64;
        }
    }

    /**
     * The real ground under a jigsaw piece: "size" = width and depth of its template, x1..z2 = the part that has to be seated,
     * both as the template is saved. The game starts such a piece at the corner of the chunk and turns it one of four ways
     * around that corner, drawn from the seed and the chunk: the same draw is made here, and the whole turned part is read,
     * edges included, with the middle of the piece, where the game takes its height.
     */
    public record Footprint(int width, int depth, int x1, int z1, int x2, int z2) {
        static final Codec<Footprint> CODEC = RecordCodecBuilder.create(i -> i.group(
                Codec.intRange(1, 512).fieldOf("width").forGetter(Footprint::width),
                Codec.intRange(1, 512).fieldOf("depth").forGetter(Footprint::depth),
                Codec.intRange(-511, 511).fieldOf("x1").forGetter(Footprint::x1),
                Codec.intRange(-511, 511).fieldOf("z1").forGetter(Footprint::z1),
                Codec.intRange(-511, 511).fieldOf("x2").forGetter(Footprint::x2),
                Codec.intRange(-511, 511).fieldOf("z2").forGetter(Footprint::z2)).apply(i, Footprint::new));

        private static final int STEP = 8;

        /** Structure.GenerationContext.makeRandom and the first draw of JigsawPlacement.addPieces (a constant start_height draws nothing). */
        static Rotation rotation(long seed, int chunkX, int chunkZ) {
            WorldgenRandom random = new WorldgenRandom(new LegacyRandomSource(0L));
            random.setLargeFeatureSeed(seed, chunkX, chunkZ);
            return Rotation.getRandom(random);
        }

        /** The middle of the piece a start in this chunk puts down, whichever way it turned. */
        BlockPos middle(long seed, int chunkX, int chunkZ) {
            BlockPos corner = new BlockPos(chunkX * 16, 0, chunkZ * 16);
            BlockPos far = turned(rotation(seed, chunkX, chunkZ), width - 1, depth - 1);
            return corner.offset(mid(corner.getX(), far.getX()), 0, mid(corner.getZ(), far.getZ()));
        }

        /** The points read, in blocks: the middle of the piece first, then the corners, sides and centre of the part, then a grid. */
        List<BlockPos> points(long seed, int chunkX, int chunkZ) {
            Rotation turn = rotation(seed, chunkX, chunkZ);
            BlockPos corner = new BlockPos(chunkX * 16, 0, chunkZ * 16);
            List<BlockPos> points = new ArrayList<>();
            points.add(middle(seed, chunkX, chunkZ));
            for (int i = 0; i <= 2; i++) {
                for (int k = 0; k <= 2; k++) {
                    points.add(corner.offset(turned(turn, x1 + (x2 - x1) * i / 2, z1 + (z2 - z1) * k / 2)));
                }
            }
            for (int x = x1; x < x2 + STEP; x += STEP) {
                for (int z = z1; z < z2 + STEP; z += STEP) {
                    points.add(corner.offset(turned(turn, Math.min(x, x2), Math.min(z, z2))));
                }
            }
            return points;
        }

        /** The blocks a box of a start in this chunk covers once turned: min x, min z, max x, max z. */
        static int[] area(long seed, int chunkX, int chunkZ, int x1, int z1, int x2, int z2) {
            Rotation turn = rotation(seed, chunkX, chunkZ);
            BlockPos a = turned(turn, x1, z1);
            BlockPos b = turned(turn, x2, z2);
            return new int[] {chunkX * 16 + Math.min(a.getX(), b.getX()), chunkZ * 16 + Math.min(a.getZ(), b.getZ()),
                    chunkX * 16 + Math.max(a.getX(), b.getX()), chunkZ * 16 + Math.max(a.getZ(), b.getZ())};
        }

        /** Whether a place of the zone's set comes within its "chunks" of the part a start in this chunk stands on. */
        boolean meets(Zone zone, ChunkGeneratorStructureState state, int chunkX, int chunkZ) {
            return meets(area(state.getLevelSeed(), chunkX, chunkZ, x1, z1, x2, z2), zone, state);
        }

        static boolean meets(int[] mine, Zone zone, ChunkGeneratorStructureState state) {
            int margin = zone.chunks() * 16;
            int reach = margin + zone.box().stream().mapToInt(Math::abs).max().orElse(0);
            int fromX = Math.floorDiv(mine[0] - reach, 16);
            int fromZ = Math.floorDiv(mine[1] - reach, 16);
            int toX = Math.floorDiv(mine[2] + reach, 16);
            int toZ = Math.floorDiv(mine[3] + reach, 16);
            // a scattered set draws one chunk in each of its cells: look at that one only
            if (zone.set().value().placement() instanceof RandomSpreadStructurePlacement drawn) {
                int step = drawn instanceof OneSitePlacement ? 0 : drawn.spacing();
                int cellX = step == 0 ? 0 : Math.floorDiv(fromX, step);
                int lastX = step == 0 ? 0 : Math.floorDiv(toX, step);
                int firstZ = step == 0 ? 0 : Math.floorDiv(fromZ, step);
                int lastZ = step == 0 ? 0 : Math.floorDiv(toZ, step);
                for (; cellX <= lastX; cellX++) {
                    for (int cellZ = firstZ; cellZ <= lastZ; cellZ++) {
                        ChunkPos start = drawn.getPotentialStructureChunk(state.getLevelSeed(), cellX * step, cellZ * step);
                        if (start.x >= fromX && start.x <= toX && start.z >= fromZ && start.z <= toZ && meets(mine, zone, state, start.x, start.z)) {
                            return true;
                        }
                    }
                }
                return false;
            }
            for (int x = fromX; x <= toX; x++) {
                for (int z = fromZ; z <= toZ; z++) {
                    if (meets(mine, zone, state, x, z)) {
                        return true;
                    }
                }
            }
            return false;
        }

        private static boolean meets(int[] mine, Zone zone, ChunkGeneratorStructureState state, int x, int z) {
            int margin = zone.chunks() * 16;
            List<Integer> box = zone.box();
            int[] other = area(state.getLevelSeed(), x, z, box.get(0), box.get(1), box.get(2), box.get(3));
            // the cheap overlap first: asking a set about its own chunk reads its ground
            return other[0] <= mine[2] + margin && other[2] >= mine[0] - margin && other[1] <= mine[3] + margin
                    && other[3] >= mine[1] - margin && lives(zone.set().value(), state, other)
                    && state.hasStructureChunkInRange(zone.set(), x, z, 0);
        }

        /**
         * Whether one of the biomes of this set lies on that ground. A placement draws its chunks in every biome and the game only
         * looks at the biome when it builds: without this, places that will never stand would push the others away. Vanilla
         * reads it at the middle of the first piece: the middle is one of the points looked at, the others are for places of several pieces.
         */
        private static boolean lives(StructureSet set, ChunkGeneratorStructureState state, int[] on) {
            int midX = on[0] + (on[2] - on[0] + 1) / 2;
            int midZ = on[1] + (on[3] - on[1] + 1) / 2;
            int wideX = (on[2] - on[0]) / 32;
            int wideZ = (on[3] - on[1]) / 32;
            for (int dx = -wideX; dx <= wideX; dx++) {
                for (int dz = -wideZ; dz <= wideZ; dz++) {
                    var biome = state.biomeSource.getNoiseBiome(QuartPos.fromBlock(midX + dx * 16), QuartPos.fromBlock(64), QuartPos.fromBlock(midZ + dz * 16),
                            state.randomState().sampler());
                    if (set.structures().stream().anyMatch(entry -> entry.structure().value().biomes().contains(biome))) {
                        return true;
                    }
                }
            }
            return false;
        }

        /** Block offset of the middle of the turned box, rounded as JigsawPlacement rounds (min + max) / 2 of world coordinates. */
        private static int mid(int corner, int far) {
            return (2 * corner + far) / 2 - corner;
        }

        static BlockPos turned(Rotation turn, int x, int z) {
            return StructureTemplate.transform(new BlockPos(x, 0, z), Mirror.NONE, turn, BlockPos.ZERO);
        }

        boolean suits(DensityFunction density, long seed, int chunkX, int chunkZ, int maxRise, int minY) {
            int low = Integer.MAX_VALUE;
            int high = Integer.MIN_VALUE;
            int y = 256;
            for (BlockPos point : points(seed, chunkX, chunkZ)) {
                y = surface(density, point.getX(), point.getZ(), y);
                low = Math.min(low, y);
                high = Math.max(high, y);
                if (low < minY || high - low > maxRise) {
                    return false;
                }
            }
            return true;
        }

        /** Highest solid block to one block, looked for from a little above the last point's: the ground rarely jumps. */
        static int surface(DensityFunction density, int x, int z, int last) {
            int y = Math.min(256, last + 24);
            if (solid(density, x, y, z)) {
                while (y < 256 && solid(density, x, y + 4, z)) {
                    y += 4;
                }
            } else {
                do {
                    y -= 4;
                } while (y > -64 && !solid(density, x, y, z));
            }
            if (solid(density, x, y + 2, z)) {
                y += 2;
            }
            return solid(density, x, y + 1, z) ? y + 1 : y;
        }

        private static boolean solid(DensityFunction density, int x, int y, int z) {
            return density.compute(new DensityFunction.SinglePointContext(x, y, z)) > 0;
        }
    }

    public static final MapCodec<ClearOfPlacement> CODEC = RecordCodecBuilder.mapCodec(i -> i.group(
            Codec.intRange(1, 4096).fieldOf("spacing").forGetter(ClearOfPlacement::spacing),
            Codec.intRange(0, 4095).fieldOf("separation").forGetter(ClearOfPlacement::separation),
            Codec.intRange(0, Integer.MAX_VALUE).fieldOf("salt").forGetter(p -> p.saltValue),
            Zone.CODEC.listOf().optionalFieldOf("clear_of", List.of()).forGetter(p -> p.clearOf),
            Ground.CODEC.optionalFieldOf("ground").forGetter(p -> p.ground),
            Apart.CODEC.optionalFieldOf("apart").forGetter(p -> p.apart)).apply(i, ClearOfPlacement::new));

    private final int saltValue;
    private final List<Zone> clearOf;
    private final Optional<Ground> ground;
    private final Optional<Apart> apart;
    /**
     * What this set already answered, per world: the sets ask one another in chains, and without it every link asks all the
     * following ones again. Only the few chunks drawn by the spacing ever get here.
     */
    private final Map<ChunkGeneratorStructureState, Map<Long, Boolean>> answers = Collections.synchronizedMap(new WeakHashMap<>());

    public ClearOfPlacement(int spacing, int separation, int salt, List<Zone> clearOf, Optional<Ground> ground, Optional<Apart> apart) {
        super(Vec3i.ZERO, FrequencyReductionMethod.DEFAULT, 1.0F, salt, Optional.empty(), spacing, separation, RandomSpreadType.LINEAR);
        if (spacing <= separation) {
            throw new IllegalArgumentException("Spacing has to be larger than separation");
        }
        this.saltValue = salt;
        this.clearOf = clearOf;
        this.ground = ground;
        this.apart = apart;
    }

    /** Every set this one asks, whichever way. */
    static List<Zone> asked(List<Zone> clearOf, Optional<Apart> apart) {
        List<Zone> all = new ArrayList<>(clearOf);
        apart.ifPresent(a -> all.addAll(a.from()));
        return all;
    }

    List<Zone> asked() {
        return asked(clearOf, apart);
    }

    @Override
    public boolean applyInteractionsWithOtherStructures(ChunkGeneratorStructureState state, int x, int z) {
        Map<Long, Boolean> known = answers.computeIfAbsent(state, s -> new ConcurrentHashMap<>());
        long chunk = ChunkPos.asLong(x, z);
        Boolean answer = known.get(chunk);
        if (answer == null) {
            // no computeIfAbsent: the question comes back here for other chunks through the sets it asks
            answer = stands(state, x, z);
            known.put(chunk, answer);
        }
        return answer;
    }

    /** A place of the world has just been given its site: what was answered before did not know it. */
    static void forget(ChunkGeneratorStructureState state) {
        for (var set : state.possibleStructureSets()) {
            if (set.value().placement() instanceof ClearOfPlacement place) {
                place.answers.remove(state);
            }
        }
    }

    private boolean stands(ChunkGeneratorStructureState state, int x, int z) {
        for (Zone zone : clearOf) {
            if (!zone.here(state)) {
                continue;
            }
            Optional<Footprint> foot = zone.box().isEmpty() ? Optional.empty() : ground.flatMap(Ground::footprint);
            if (foot.map(f -> f.meets(zone, state, x, z)).orElseGet(() -> state.hasStructureChunkInRange(zone.set(), x, z, zone.chunks()))) {
                return false;
            }
        }
        if (apart.isPresent() && !apart.get().holds(state, x, z)) {
            return false;
        }
        return ground.isEmpty() || ground.get().suits(state.randomState().router().finalDensity(), state.getLevelSeed(), x, z, x * 16 + 8, z * 16 + 8);
    }

    @Override
    public StructurePlacementType<?> type() {
        return DuneCreatures.CLEAR_OF.get();
    }
}
