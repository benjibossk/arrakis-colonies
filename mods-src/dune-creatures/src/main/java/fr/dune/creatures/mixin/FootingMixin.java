package fr.dune.creatures.mixin;

import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.tags.TagKey;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.ChunkPos;
import net.minecraft.world.level.StructureManager;
import net.minecraft.world.level.WorldGenLevel;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.FallingBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.ChunkGenerator;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import net.minecraft.world.level.levelgen.structure.Structure;
import net.minecraft.world.level.levelgen.structure.StructurePiece;
import net.minecraft.world.level.levelgen.structure.pieces.PiecesContainer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * The ground is raised under a city before the ravines are dug: one that passes there leaves the slab in the air.
 * Under the structures of dune:solid_footing the hole is filled with the rock it stops on, as the woodland mansion does.
 */
@Mixin(Structure.class)
public abstract class FootingMixin {
    @Unique
    private static final TagKey<Structure> DUNE$FOOTING =
            TagKey.create(Registries.STRUCTURE, ResourceLocation.fromNamespaceAndPath("dune", "solid_footing"));
    @Unique
    private static final int DUNE$DEEPEST = 80;
    @Unique
    private static final int DUNE$ROCK = 6; // this many full blocks in a row hold the slab: stop there

    @Inject(method = "afterPlace", at = @At("HEAD"))
    private void duneCreatures$footing(WorldGenLevel level, StructureManager structures, ChunkGenerator generator,
            RandomSource random, BoundingBox chunk, ChunkPos pos, PiecesContainer pieces, CallbackInfo info) {
        if (!level.registryAccess().registryOrThrow(Registries.STRUCTURE).wrapAsHolder((Structure) (Object) this).is(DUNE$FOOTING)) {
            return;
        }
        for (StructurePiece piece : pieces.pieces()) {
            BoundingBox box = piece.getBoundingBox();
            if (!box.intersects(chunk)) {
                continue;
            }
            for (int x = Math.max(box.minX(), chunk.minX()); x <= Math.min(box.maxX(), chunk.maxX()); x++) {
                for (int z = Math.max(box.minZ(), chunk.minZ()); z <= Math.min(box.maxZ(), chunk.maxZ()); z++) {
                    dune$fill(level, x, box.minY(), z);
                }
            }
        }
    }

    @Unique
    private static void dune$fill(WorldGenLevel level, int x, int slab, int z) {
        BlockPos.MutableBlockPos at = new BlockPos.MutableBlockPos(x, slab, z);
        if (level.isEmptyBlock(at)) {
            return; // the structure leaves this column alone
        }
        int floor = Math.max(level.getMinBuildHeight() + 1, slab - DUNE$DEEPEST);
        int last = slab, solid = 0; // last: the lowest hole
        int y = slab - 1;
        BlockState rock = Blocks.SANDSTONE.defaultBlockState();
        for (; y > floor && solid < DUNE$ROCK; y--) {
            BlockState state = level.getBlockState(at.setY(y));
            if (state.isCollisionShapeFullBlock(level, at)) {
                if (solid++ == 0 && !(state.getBlock() instanceof FallingBlock)) {
                    rock = state;
                }
            } else {
                solid = 0;
                last = y;
            }
        }
        for (y = slab - 1; y >= last; y--) {
            if (!level.getBlockState(at.setY(y)).isCollisionShapeFullBlock(level, at)) {
                level.setBlock(at, rock, Block.UPDATE_CLIENTS);
            }
        }
    }
}
