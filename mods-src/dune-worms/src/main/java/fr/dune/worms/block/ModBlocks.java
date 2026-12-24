package fr.dune.worms.block;

import fr.dune.worms.DuneWorms;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.material.MapColor;
import net.minecraft.world.level.material.PushReaction;
import net.neoforged.neoforge.registries.DeferredBlock;
import net.neoforged.neoforge.registries.DeferredRegister;

public class ModBlocks {
    public static final DeferredRegister.Blocks BLOCKS = DeferredRegister.createBlocks(DuneWorms.MODID);

    public static final DeferredBlock<ThumperBlock> THUMPER = BLOCKS.register("thumper",
            () -> new ThumperBlock(BlockBehaviour.Properties.of()
                    // Not a copy of the piston: its rules read "extended", which this block does not have, and that crashed the client.
                    .mapColor(MapColor.STONE).noOcclusion().strength(0.5F).pushReaction(PushReaction.DESTROY)
                    .isRedstoneConductor((s, l, p) -> false).isSuffocating((s, l, p) -> false).isViewBlocking((s, l, p) -> false)));
}
