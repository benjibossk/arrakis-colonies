package fr.dune.defenses;

import com.simibubi.create.content.kinetics.base.KineticBlock;
import com.simibubi.create.foundation.block.IBE;
import dev.ryanhcode.sable.api.block.BlockSubLevelAssemblyListener;
import java.util.List;
import net.minecraft.ChatFormatting;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.item.context.BlockPlaceContext;
import net.minecraft.world.item.context.UseOnContext;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.LevelReader;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Mirror;
import net.minecraft.world.level.block.Rotation;
import net.minecraft.world.level.block.entity.BlockEntityType;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.level.block.state.properties.BooleanProperty;
import net.minecraft.world.level.block.state.properties.DirectionProperty;
import net.minecraft.world.phys.BlockHitResult;
import net.neoforged.neoforge.common.Tags;

/** The one new block of the turret, driven from below. Its facing gives the front of the plan. */
public final class TurretControlBlock extends KineticBlock implements IBE<TurretControlBlockEntity>, BlockSubLevelAssemblyListener {
    public static final BooleanProperty ASSEMBLED = BooleanProperty.create("assembled");
    public static final DirectionProperty FACING = BlockStateProperties.HORIZONTAL_FACING;

    public TurretControlBlock(Properties properties) {
        super(properties);
        registerDefaultState(defaultBlockState().setValue(ASSEMBLED, false).setValue(FACING, Direction.NORTH));
    }

    @Override
    public void appendHoverText(ItemStack stack, Item.TooltipContext context, List<Component> lines, TooltipFlag flag) {
        for (String line : List.of("tooltip.dune_defenses.raised", "tooltip.dune_defenses.stowed")) {
            lines.add(Component.translatable(line).withStyle(ChatFormatting.GRAY));
        }
    }

    @Override
    protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
        super.createBlockStateDefinition(builder.add(ASSEMBLED, FACING));
    }

    @Override
    public BlockState getStateForPlacement(BlockPlaceContext context) {
        return defaultBlockState().setValue(FACING, context.getHorizontalDirection().getOpposite());
    }

    @Override
    protected BlockState rotate(BlockState state, Rotation rotation) {
        return state.setValue(FACING, rotation.rotate(state.getValue(FACING)));
    }

    @Override
    protected BlockState mirror(BlockState state, Mirror mirror) {
        return rotate(state, mirror.getRotation(state.getValue(FACING)));
    }

    @Override
    public Direction.Axis getRotationAxis(BlockState state) {
        return Direction.Axis.Y;
    }

    @Override
    public boolean hasShaftTowards(LevelReader level, BlockPos pos, BlockState state, Direction face) {
        return face == Direction.DOWN;
    }

    @Override
    protected boolean areStatesKineticallyEquivalent(BlockState before, BlockState after) {
        return before.getBlock() == after.getBlock();
    }

    @Override
    protected InteractionResult useWithoutItem(BlockState state, Level level, BlockPos pos, Player player, BlockHitResult hit) {
        if (player.getMainHandItem().is(Tags.Items.TOOLS_WRENCH)) {
            return InteractionResult.PASS;
        }
        if (level.getBlockEntity(pos) instanceof TurretControlBlockEntity turret && !level.isClientSide) {
            turret.clicked(player, player.isShiftKeyDown());
        }
        return InteractionResult.sidedSuccess(level.isClientSide);
    }

    @Override
    public InteractionResult onWrenched(BlockState state, UseOnContext context) {
        if (state.getValue(ASSEMBLED)) {
            return InteractionResult.PASS;
        }
        if (!context.getLevel().isClientSide) {
            context.getLevel().setBlockAndUpdate(context.getClickedPos(), state.cycle(FACING));
        }
        return InteractionResult.sidedSuccess(context.getLevel().isClientSide);
    }

    @Override
    public void onRemove(BlockState state, Level level, BlockPos pos, BlockState newState, boolean moved) {
        if (!state.is(newState.getBlock()) && level instanceof ServerLevel server
                && level.getBlockEntity(pos) instanceof TurretControlBlockEntity turret) {
            turret.controlLost(server);
        }
        super.onRemove(state, level, pos, newState, moved);
    }

    @Override
    public void beforeMove(ServerLevel from, ServerLevel to, BlockState state, BlockPos pos, BlockPos target) {
        if (from.getBlockEntity(pos) instanceof TurretControlBlockEntity turret) {
            turret.carriedAway();
        }
    }

    @Override
    public void afterMove(ServerLevel from, ServerLevel to, BlockState state, BlockPos pos, BlockPos target) {
    }

    @Override
    public Class<TurretControlBlockEntity> getBlockEntityClass() {
        return TurretControlBlockEntity.class;
    }

    @Override
    public BlockEntityType<? extends TurretControlBlockEntity> getBlockEntityType() {
        return DuneDefenses.CONTROL_ENTITY.get();
    }
}
