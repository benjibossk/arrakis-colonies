package fr.dune.creatures;

import com.mojang.serialization.Codec;
import com.mojang.serialization.MapCodec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import java.util.List;
import java.util.Optional;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.Holder;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.WorldGenLevel;
import net.minecraft.world.level.block.Rotation;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.levelgen.DensityFunction;
import net.minecraft.world.level.levelgen.structure.Structure;
import net.minecraft.world.level.levelgen.structure.StructureType;
import net.minecraft.world.level.levelgen.structure.pools.DimensionPadding;
import net.minecraft.world.level.levelgen.structure.pools.JigsawPlacement;
import net.minecraft.world.level.levelgen.structure.pools.StructureTemplatePool;
import net.minecraft.world.level.levelgen.structure.pools.alias.PoolAliasLookup;
import net.minecraft.world.level.levelgen.structure.templatesystem.LiquidSettings;

/**
 * A whole town on one level: a jigsaw whose street lies at the middle height of its own ground, and whose ground is made level
 * before the first tile is laid (TownGround), with a slope of "margin" blocks all round. The adaptation of the game reaches
 * twelve blocks up and down and no more: a hill would stand in the houses.
 * The boxes are written from the corner of the start chunk, as the templates are saved, and turn with them.
 */
public final class TownStructure extends Structure {
    private static final int SEA = 62;      // the highest block of water
    private static final int WATER = 58;    // nothing that grows starts lower
    private static final int VEIN = 12;     // how far the vein of an ore reaches

    /** x1, z1, x2, z2 */
    private static final Codec<List<Integer>> BOX = Codec.intRange(-143, 143).listOf(4, 4);

    public static final MapCodec<TownStructure> CODEC = RecordCodecBuilder.mapCodec(i -> i.group(
            settingsCodec(i),
            StructureTemplatePool.CODEC.fieldOf("start_pool").forGetter(s -> s.startPool),
            Codec.intRange(1, 64).fieldOf("size").forGetter(s -> s.size),
            Codec.intRange(1, 128).fieldOf("max_distance_from_center").forGetter(s -> s.reach),
            BOX.fieldOf("area").forGetter(s -> s.area),
            Codec.intRange(0, 32).fieldOf("margin").forGetter(s -> s.margin),
            BOX.listOf().optionalFieldOf("roads", List.of()).forGetter(s -> s.roads),
            BOX.listOf().optionalFieldOf("clear", List.of()).forGetter(s -> s.clear)).apply(i, TownStructure::new));

    private static volatile boolean any;

    private final Holder<StructureTemplatePool> startPool;
    private final int size;
    private final int reach;
    final List<Integer> area;
    final int margin;
    final List<List<Integer>> roads;    // the strips of the margin where a road leaves by a gate
    private final List<List<Integer>> clear;    // where nothing grows outside the walls: before the gates

    public TownStructure(StructureSettings settings, Holder<StructureTemplatePool> startPool, int size, int reach, List<Integer> area, int margin,
            List<List<Integer>> roads, List<List<Integer>> clear) {
        super(settings);
        this.startPool = startPool;
        this.size = size;
        this.reach = reach;
        this.area = area;
        this.margin = margin;
        this.roads = roads;
        this.clear = clear;
        any = true;
    }

    @Override
    protected Optional<GenerationStub> findGenerationPoint(GenerationContext context) {
        ChunkPos chunk = context.chunkPos();
        DensityFunction density = context.randomState().router().finalDensity();
        Rotation turn = ClearOfPlacement.Footprint.rotation(context.seed(), chunk.x, chunk.z);
        BlockPos corner = new BlockPos(chunk.getMinBlockX(), 0, chunk.getMinBlockZ());
        int street = street(density, turn, corner, area);
        // the start is a slab under the town: earth one block over it, the street one more
        BlockPos at = corner.atY(street - 1);
        return JigsawPlacement.addPieces(context, startPool, Optional.empty(), size, at, false, Optional.empty(), reach,
                PoolAliasLookup.EMPTY, DimensionPadding.ZERO, LiquidSettings.APPLY_WATERLOGGING)
                .map(stub -> new GenerationStub(stub.position(), pieces -> {
                    // first of all the pieces, so that every chunk is made level before it gets its houses
                    pieces.addPiece(new TownGround(this, turn, corner, street, ends(density, turn, corner, street)));
                    stub.generator().ifLeft(make -> make.accept(pieces)).ifRight(made -> made.build().pieces().forEach(pieces::addPiece));
                }));
    }

    /** The middle height of the ground, never under the water: the same one the search counts with (OneSitePlacement.measured). */
    static int street(DensityFunction density, Rotation turn, BlockPos corner, List<Integer> area) {
        int[] heights = OneSitePlacement.grid(area).stream().map(p -> ClearOfPlacement.Footprint.turned(turn, p.getX(), p.getZ()).offset(corner))
                .mapToInt(p -> ClearOfPlacement.Footprint.surface(density, p.getX(), p.getZ(), 64)).sorted().toArray();
        return Math.max(heights[heights.length / 2], SEA + 1);
    }

    /** The height of the land where every road ends, out of the slope. */
    private int[] ends(DensityFunction density, Rotation turn, BlockPos corner, int street) {
        return roads.stream().mapToInt(r -> {
            int x = r.get(0) < area.get(0) ? r.get(0) : r.get(2) > area.get(2) ? r.get(2) : (r.get(0) + r.get(2)) / 2;
            int z = r.get(1) < area.get(1) ? r.get(1) : r.get(3) > area.get(3) ? r.get(3) : (r.get(1) + r.get(3)) / 2;
            BlockPos p = ClearOfPlacement.Footprint.turned(turn, x, z).offset(corner);
            return Math.max(SEA, ClearOfPlacement.Footprint.surface(density, p.getX(), p.getZ(), street));
        }).toArray();
    }

    /**
     * Whether nothing may grow there: a tree on a street, a rock on a roof. The veins come after the towns too, and turn the stone
     * and the andesite of a wall into earth: none starts near one. Asked for every plant of the world: the quick answers first.
     */
    public static boolean paved(WorldGenLevel level, BlockPos pos, boolean vein) {
        if (!any || pos.getY() < (vein ? WATER - VEIN : WATER) || !level.hasChunk(pos.getX() >> 4, pos.getZ() >> 4)) {
            return false;
        }
        if (paved(level, level.getChunk(pos), pos, vein)) {
            return true;
        }
        // the clearing before a gate may end in a chunk that does not know the town: the ones beside it do
        for (Direction side : vein ? List.<Direction>of() : Direction.Plane.HORIZONTAL) {
            int x = (pos.getX() >> 4) + side.getStepX(), z = (pos.getZ() >> 4) + side.getStepZ();
            if (level.hasChunk(x, z) && paved(level, level.getChunk(x, z), pos, false)) {
                return true;
            }
        }
        return false;
    }

    private static boolean paved(WorldGenLevel level, ChunkAccess chunk, BlockPos pos, boolean vein) {
        for (var entry : chunk.getAllReferences().entrySet()) {
            if (entry.getKey() instanceof TownStructure town) {
                for (long start : entry.getValue()) {
                    if (within(level, start, town.area, vein ? VEIN : 0, pos)) {
                        return true;
                    }
                    for (List<Integer> box : town.clear) {
                        if (within(level, start, box, 0, pos)) {
                            return true;
                        }
                    }
                }
            }
        }
        return false;
    }

    private static boolean within(WorldGenLevel level, long start, List<Integer> of, int more, BlockPos pos) {
        int[] box = ClearOfPlacement.Footprint.area(level.getSeed(), ChunkPos.getX(start), ChunkPos.getZ(start), of.get(0), of.get(1), of.get(2), of.get(3));
        return pos.getX() >= box[0] - more && pos.getX() <= box[2] + more && pos.getZ() >= box[1] - more && pos.getZ() <= box[3] + more;
    }

    @Override
    public StructureType<?> type() {
        return DuneCreatures.TOWN.get();
    }
}
