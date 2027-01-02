package fr.dune.creatures.mixin;

import fr.dune.creatures.TownStructure;
import net.minecraft.core.BlockPos;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.WorldGenLevel;
import net.minecraft.world.level.chunk.ChunkGenerator;
import net.minecraft.world.level.levelgen.feature.ConfiguredFeature;
import net.minecraft.world.level.levelgen.feature.configurations.OreConfiguration;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/** The plants come after the towns, on any grass they find: none inside the walls of a town of ours (TownStructure).
 * The veins of earth and ore come after them as well, in any stone. */
@Mixin(ConfiguredFeature.class)
public abstract class PavedMixin {
    @Inject(method = "place", at = @At("HEAD"), cancellable = true)
    private void duneCreatures$paved(WorldGenLevel level, ChunkGenerator generator, RandomSource random, BlockPos pos, CallbackInfoReturnable<Boolean> info) {
        if (TownStructure.paved(level, pos, ((ConfiguredFeature<?, ?>) (Object) this).config() instanceof OreConfiguration)) {
            info.setReturnValue(false);
        }
    }
}
