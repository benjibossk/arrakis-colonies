package fr.dune.defenses;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.StringArgumentType;
import com.mojang.brigadier.context.CommandContext;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import java.util.function.BiFunction;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.commands.arguments.EntityArgument;
import net.minecraft.commands.arguments.coordinates.BlockPosArgument;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;

/** For the tests of the team, operators only. Players do everything by clicking the control block. */
final class TurretCommand {
    private TurretCommand() {
    }

    static void register(CommandDispatcher<CommandSourceStack> dispatcher) {
        dispatcher.register(Commands.literal("dune_defenses").requires(source -> source.hasPermission(2))
                .then(Commands.literal("build").then(Commands.argument("pos", BlockPosArgument.blockPos())
                        .then(Commands.argument("house", StringArgumentType.word())
                                .then(Commands.argument("facing", StringArgumentType.word()).executes(TurretCommand::build)))))
                .then(at("press", (turret, world) -> {
                    turret.press(world);
                    return turret.describe();
                }))
                .then(at("state", (turret, world) -> turret.describe()))
                .then(at("gap", (turret, world) -> {
                    TurretPlan.Gap gap = turret.gap();
                    return gap == null ? "complete" : gap.count() + " wrong, first " + gap.first().offset().toShortString()
                            + " wants " + gap.first().state() + " has " + gap.found();
                }))
                .then(Commands.literal("click").then(Commands.argument("player", EntityArgument.player())
                        .then(Commands.argument("pos", BlockPosArgument.blockPos())
                                .then(Commands.literal("plain").executes(context -> click(context, false)))
                                .then(Commands.literal("sneak").executes(context -> click(context, true)))))));
    }

    private static com.mojang.brigadier.builder.ArgumentBuilder<CommandSourceStack, ?> at(String name,
            BiFunction<TurretControlBlockEntity, ServerLevel, String> action) {
        return Commands.literal(name).then(Commands.argument("pos", BlockPosArgument.blockPos()).executes(context -> {
            TurretControlBlockEntity turret = turret(context);
            String answer = turret == null ? "no turret control here" : action.apply(turret, context.getSource().getLevel());
            context.getSource().sendSuccess(() -> Component.literal(answer), false);
            return turret == null ? 0 : 1;
        }));
    }

    private static TurretControlBlockEntity turret(CommandContext<CommandSourceStack> context) throws CommandSyntaxException {
        BlockPos pos = BlockPosArgument.getLoadedBlockPos(context, "pos");
        return context.getSource().getLevel().getBlockEntity(pos) instanceof TurretControlBlockEntity turret ? turret : null;
    }

    private static int click(CommandContext<CommandSourceStack> context, boolean sneaking) throws CommandSyntaxException {
        Player player = EntityArgument.getPlayer(context, "player");
        TurretControlBlockEntity turret = turret(context);
        if (turret != null) {
            turret.clicked(player, sneaking);
            context.getSource().sendSuccess(() -> Component.literal(turret.describe()), false);
        }
        return turret == null ? 0 : 1;
    }

    private static int build(CommandContext<CommandSourceStack> context) throws CommandSyntaxException {
        ServerLevel world = context.getSource().getLevel();
        BlockPos pos = BlockPosArgument.getLoadedBlockPos(context, "pos");
        int house = TurretPlan.HOUSES.indexOf(StringArgumentType.getString(context, "house"));
        Direction facing = Direction.byName(StringArgumentType.getString(context, "facing"));
        if (house < 0 || facing == null || facing.getAxis().isVertical()) {
            context.getSource().sendFailure(Component.literal("unknown house or facing"));
            return 0;
        }
        for (TurretPlan.Cell cell : TurretPlan.of(house, facing).cells) {
            BlockState state = cell.state().hasProperty(TurretControlBlock.FACING) && cell.offset().equals(BlockPos.ZERO)
                    ? cell.state().setValue(TurretControlBlock.FACING, facing) : cell.state();
            world.setBlock(pos.offset(cell.offset()), state, Block.UPDATE_ALL);
        }
        if (world.getBlockEntity(pos) instanceof TurretControlBlockEntity turret) {
            turret.setHouse(house);
            context.getSource().sendSuccess(() -> Component.literal(turret.describe()), false);
        }
        return 1;
    }
}
