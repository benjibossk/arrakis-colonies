package fr.dune.defenses;

import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.util.RandomSource;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.LevelReader;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.RenderShape;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.BooleanProperty;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.VoxelShape;

/** Invisible and solid: holds the place of a block kept aside. No block entity, no state that changes with the movement. */
public final class TurretPartBlock extends Block {
    public static final BooleanProperty HATCH = BooleanProperty.create("hatch");
    private static final VoxelShape PLATE = Block.box(0, 13, 0, 16, 16, 16);
    private static final int ORPHAN_REACH = 9;

    public TurretPartBlock(Properties properties) {
        super(properties);
        registerDefaultState(defaultBlockState().setValue(HATCH, false));
    }

    @Override
    protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
        builder.add(HATCH);
    }

    @Override
    protected RenderShape getRenderShape(BlockState state) {
        return RenderShape.INVISIBLE;
    }

    @Override
    protected VoxelShape getShape(BlockState state, BlockGetter level, BlockPos pos, CollisionContext context) {
        return state.getValue(HATCH) ? PLATE : super.getShape(state, level, pos, context);
    }

    @Override
    protected boolean propagatesSkylightDown(BlockState state, BlockGetter level, BlockPos pos) {
        return true;
    }

    @Override
    public ItemStack getCloneItemStack(LevelReader level, BlockPos pos, BlockState state) {
        return new ItemStack(DuneDefenses.CONTROL_ITEM.get());
    }

    @Override
    protected InteractionResult useWithoutItem(BlockState state, Level level, BlockPos pos, Player player, BlockHitResult hit) {
        if (!level.isClientSide) {
            TurretControlBlockEntity turret = TurretControlBlockEntity.holding(level, pos);
            if (turret != null) {
                turret.clicked(player, player.isShiftKeyDown());
            }
        }
        return InteractionResult.sidedSuccess(level.isClientSide);
    }

    @Override
    protected void onRemove(BlockState state, Level level, BlockPos pos, BlockState newState, boolean moved) {
        if (!level.isClientSide && !newState.is(this)) {
            TurretControlBlockEntity turret = TurretControlBlockEntity.holding(level, pos);
            if (turret != null) {
                turret.partLost(pos);
            }
        }
        super.onRemove(state, level, pos, newState, moved);
    }

    /** A part whose control is gone (a world cut short between two saves) clears itself. */
    @Override
    protected void randomTick(BlockState state, ServerLevel level, BlockPos pos, RandomSource random) {
        if (TurretControlBlockEntity.holding(level, pos) != null
                || !level.hasChunksAt(pos.offset(-2, 0, -2), pos.offset(2, 0, 2))) {
            return;
        }
        for (BlockPos near : BlockPos.betweenClosed(pos.offset(-2, -ORPHAN_REACH, -2), pos.offset(2, 0, 2))) {
            if (level.getBlockState(near).is(DuneDefenses.CONTROL.get())
                    && level.getBlockState(near).getValue(TurretControlBlock.ASSEMBLED)) {
                return;
            }
        }
        level.removeBlock(pos, false);
    }
}
