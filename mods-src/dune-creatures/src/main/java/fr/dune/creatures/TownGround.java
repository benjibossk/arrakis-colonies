package fr.dune.creatures;

import net.minecraft.core.BlockPos;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.util.Mth;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.StructureManager;
import net.minecraft.world.level.WorldGenLevel;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.Rotation;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.ChunkGenerator;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import net.minecraft.world.level.levelgen.structure.StructurePiece;
import net.minecraft.world.level.levelgen.structure.pieces.StructurePieceSerializationContext;

/**
 * The ground of a town, one chunk at a time and before its houses. Under the town: everything over the street goes, the hollows
 * and the water below it are filled. Around it, over the margin, the land goes smoothly from the street to what it was, and keeps
 * its own grass or sand; where a road leaves by a gate the slope is even and paved.
 * Heights here are those of the highest block of the ground, not of the air over it.
 */
public final class TownGround extends StructurePiece {
    private static final int SEA = 62;
    private static final int DEEPEST = 80;
    private static final int ROCK = 6;      // this many full blocks in a row carry a town: stop there
    private static final int EARTH = 3;     // blocks of earth under the surface
    private static final int VERGE = 4;     // trodden blocks on each side of a road, level with it
    private static final int SHOULDER = 7;  // blocks beside these that bend to them

    private final Rotation turn;            // the town is saved unturned, its corner at the corner of the start chunk
    private final BlockPos corner;
    private final int street;
    private final int margin;
    private final int[] area;
    private final int[] roads;              // x1, z1, x2, z2 and the height of the land at the far end, for each

    TownGround(TownStructure town, Rotation turn, BlockPos corner, int street, int[] ends) {
        super(DuneCreatures.TOWN_GROUND.get(), 0, box(town, turn, corner, street));
        this.turn = turn;
        this.corner = corner;
        this.street = street;
        this.margin = town.margin;
        this.area = town.area.stream().mapToInt(Integer::intValue).toArray();
        this.roads = new int[ends.length * 5];
        for (int i = 0; i < ends.length; i++) {
            for (int k = 0; k < 4; k++) {
                roads[i * 5 + k] = town.roads.get(i).get(k);
            }
            roads[i * 5 + 4] = ends[i];
        }
    }

    public TownGround(CompoundTag tag) {
        super(DuneCreatures.TOWN_GROUND.get(), tag);
        turn = Rotation.values()[tag.getInt("turn")];
        corner = new BlockPos(tag.getInt("x"), 0, tag.getInt("z"));
        street = tag.getInt("street");
        margin = tag.getInt("margin");
        area = tag.getIntArray("area");
        roads = tag.getIntArray("roads");
    }

    @Override
    protected void addAdditionalSaveData(StructurePieceSerializationContext context, CompoundTag tag) {
        tag.putInt("turn", turn.ordinal());
        tag.putInt("x", corner.getX());
        tag.putInt("z", corner.getZ());
        tag.putInt("street", street);
        tag.putInt("margin", margin);
        tag.putIntArray("area", area);
        tag.putIntArray("roads", roads);
    }

    private static BoundingBox box(TownStructure town, Rotation turn, BlockPos corner, int street) {
        BlockPos a = ClearOfPlacement.Footprint.turned(turn, town.area.get(0) - town.margin, town.area.get(1) - town.margin).offset(corner);
        BlockPos b = ClearOfPlacement.Footprint.turned(turn, town.area.get(2) + town.margin, town.area.get(3) + town.margin).offset(corner);
        return BoundingBox.fromCorners(a.atY(street - 8), b.atY(street + 8));
    }

    @Override
    public void postProcess(WorldGenLevel level, StructureManager structures, ChunkGenerator generator, RandomSource random, BoundingBox chunk,
            ChunkPos pos, BlockPos pivot) {
        Rotation back = switch (turn) {
            case CLOCKWISE_90 -> Rotation.COUNTERCLOCKWISE_90;
            case COUNTERCLOCKWISE_90 -> Rotation.CLOCKWISE_90;
            default -> turn;
        };
        for (int x = Math.max(boundingBox.minX(), chunk.minX()); x <= Math.min(boundingBox.maxX(), chunk.maxX()); x++) {
            for (int z = Math.max(boundingBox.minZ(), chunk.minZ()); z <= Math.min(boundingBox.maxZ(), chunk.maxZ()); z++) {
                BlockPos saved = ClearOfPlacement.Footprint.turned(back, x - corner.getX(), z - corner.getZ());
                double away = Math.hypot(beyond(saved.getX(), area[0], area[2]), beyond(saved.getZ(), area[1], area[3]));
                if (away == 0) {
                    bring(level, x, z, street - 1, null, true);
                } else if (away <= margin) {
                    slope(level, x, z, saved, away);
                }
            }
        }
    }

    private static int beyond(int at, int low, int high) {
        return Math.max(0, Math.max(low - at, at - high));
    }

    private void slope(WorldGenLevel level, int x, int z, BlockPos saved, double away) {
        int land = level.getHeight(Heightmap.Types.OCEAN_FLOOR_WG, x, z) - 1;
        double part = away / (margin + 1);
        double wanted = Mth.lerp(part * part * (3 - 2 * part), street, land);
        int road = VERGE + 1;
        for (int i = 0; i < roads.length; i += 5) {
            int beside = Math.max(beyond(saved.getX(), roads[i], roads[i + 2]), beyond(saved.getZ(), roads[i + 1], roads[i + 3]));
            if (beside < VERGE + SHOULDER) {
                wanted = Mth.lerp((double) Math.max(0, beside - VERGE) / SHOULDER, Mth.lerp(part, street, roads[i + 4]), wanted);
                road = Math.min(road, beside);
            }
        }
        int top = (int) Math.round(wanted);
        BlockState paved = road == 0 ? paving(x, z) : road <= VERGE ? trodden(x, z, road) : null;
        if (top != land || paved != null) {
            bring(level, x, z, top, paved, false);
        }
    }

    /** The verge of a road: gravel, cobbles and trodden earth, the grass coming back at its edge. */
    private static BlockState trodden(int x, int z, int beside) {
        int pick = Math.floorMod((int) (Mth.getSeed(x, 0, z) >> 16), 20);
        if (beside == VERGE && pick >= 11) {
            return null;
        }
        return (pick < 9 ? Blocks.GRAVEL : pick < 12 ? Blocks.COBBLESTONE : pick < 17 ? Blocks.DIRT_PATH : Blocks.ANDESITE).defaultBlockState();
    }

    private static BlockState paving(int x, int z) {
        return switch (Math.floorMod(x * 31 + z * 17 + x * z, 5)) {
            case 0, 1 -> Blocks.COBBLESTONE.defaultBlockState();
            case 2, 3 -> Blocks.STONE_BRICKS.defaultBlockState();
            default -> Blocks.POLISHED_ANDESITE.defaultBlockState();
        };
    }

    /** Brings one column to this height. "all": also what hangs over it, the branch of a tree of the next chunk for instance. */
    private static void bring(WorldGenLevel level, int x, int z, int top, BlockState paved, boolean all) {
        BlockPos.MutableBlockPos at = new BlockPos.MutableBlockPos(x, 0, z);
        int land = level.getHeight(Heightmap.Types.OCEAN_FLOOR_WG, x, z) - 1;
        BlockState skin = level.getBlockState(at.setY(land));
        if (!skin.isCollisionShapeFullBlock(level, at) || !skin.getFluidState().isEmpty()) {
            skin = Blocks.GRASS_BLOCK.defaultBlockState();
        }
        for (int y = all ? Math.max(land, level.getHeight(Heightmap.Types.WORLD_SURFACE, x, z)) : land + 1; y > top; y--) {
            BlockState state = level.getBlockState(at.setY(y));
            if (!state.isAir() && (all || y > SEA || state.getFluidState().isEmpty())) {
                level.setBlock(at, Blocks.AIR.defaultBlockState(), Block.UPDATE_CLIENTS);
            }
        }
        // from the top down: the surface, a little earth, then rock, until the ground carries
        BlockState first = paved != null ? paved : land < SEA && top > SEA ? Blocks.GRASS_BLOCK.defaultBlockState() : skin;
        int solid = 0;
        for (int y = top, floor = Math.max(level.getMinBuildHeight() + 1, top - DEEPEST); y > floor && solid < ROCK; y--) {
            boolean full = level.getBlockState(at.setY(y)).isCollisionShapeFullBlock(level, at);
            solid = full ? solid + 1 : 0;
            if (y == top || !full) {
                level.setBlock(at, y == top ? first : y >= top - EARTH ? Blocks.DIRT.defaultBlockState() : Blocks.STONE.defaultBlockState(), Block.UPDATE_CLIENTS);
            }
        }
    }
}
