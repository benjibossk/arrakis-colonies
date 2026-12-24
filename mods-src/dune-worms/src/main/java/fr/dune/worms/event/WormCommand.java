package fr.dune.worms.event;

import com.mojang.brigadier.arguments.StringArgumentType;
import com.mojang.brigadier.context.CommandContext;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import com.mojang.brigadier.exceptions.SimpleCommandExceptionType;
import fr.dune.worms.DuneWorms;
import fr.dune.worms.entity.IK.worm.WormChainEntity;
import fr.dune.worms.entity.IK.worm.WormHeadSegment;
import fr.dune.worms.entity.IK.worm.WormSegment;
import fr.dune.worms.entity.IK.worm.WormSize;
import fr.dune.worms.entity.ModEntities;
import fr.dune.worms.helper.SandSink;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.commands.SharedSuggestionProvider;
import net.minecraft.commands.arguments.coordinates.Vec3Argument;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.phys.Vec3;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.neoforge.event.RegisterCommandsEvent;

/** /dune_worms spawn (small|adult|large|giant|random) [pos], for operators. */
@EventBusSubscriber(modid = DuneWorms.MODID)
public final class WormCommand {
    private static final String RANDOM = "random";
    private static final double AHEAD = 60;
    private static final SimpleCommandExceptionType UNKNOWN_SIZE =
            new SimpleCommandExceptionType(Component.translatable("commands.dune_worms.unknown_size"));

    private static final int POSED_SEGMENTS = 14;

    private WormCommand() {
    }

    @SubscribeEvent
    public static void register(RegisterCommandsEvent event) {
        event.getDispatcher().register(Commands.literal(DuneWorms.MODID)
                .requires(source -> source.hasPermission(2))
                .then(Commands.literal("spawn")
                        .then(Commands.argument("size", StringArgumentType.word())
                                .suggests((context, builder) -> {
                                    builder.suggest(RANDOM);
                                    return SharedSuggestionProvider.suggest(Arrays.stream(WormSize.values()).map(WormSize::getSerializedName), builder);
                                })
                                .executes(context -> spawn(context, ahead(context.getSource())))
                                .then(Commands.argument("pos", Vec3Argument.vec3())
                                        .executes(context -> spawn(context, Vec3Argument.getVec3(context, "pos"))))))
                .then(Commands.literal("pose")
                        .then(Commands.argument("size", StringArgumentType.word())
                                .suggests((context, builder) -> SharedSuggestionProvider.suggest(Arrays.stream(WormSize.values()).map(WormSize::getSerializedName), builder))
                                .executes(context -> pose(context, null))
                                .then(Commands.argument("pos", Vec3Argument.vec3())
                                        .executes(context -> pose(context, Vec3Argument.getVec3(context, "pos"))))))
                .then(Commands.literal("sink")
                        .then(Commands.argument("size", StringArgumentType.word())
                                .suggests((context, builder) -> SharedSuggestionProvider.suggest(Arrays.stream(WormSize.values()).map(WormSize::getSerializedName), builder))
                                .then(Commands.argument("pos", Vec3Argument.vec3()).executes(WormCommand::sink))))
                .then(Commands.literal("unpose").executes(WormCommand::unpose)));
    }

    /** Under the sand, some way ahead of whoever types the command. */
    private static Vec3 ahead(CommandSourceStack source) {
        Vec3 pos = source.getPosition().add(Vec3.directionFromRotation(0, source.getRotation().y).scale(AHEAD));
        int ground = source.getLevel().getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, BlockPos.containing(pos).getX(), BlockPos.containing(pos).getZ());
        return new Vec3(pos.x, ground - 5, pos.z);
    }

    private static int spawn(CommandContext<CommandSourceStack> context, Vec3 pos) throws CommandSyntaxException {
        CommandSourceStack source = context.getSource();
        ServerLevel level = source.getLevel();
        String name = StringArgumentType.getString(context, "size");
        WormSize size = name.equals(RANDOM) ? WormSize.random(level.random) : WormSize.byName(name);
        if (size == null) throw UNKNOWN_SIZE.create();

        WormChainEntity worm = new WormChainEntity(ModEntities.WORM_CHAIN.get(), level);
        worm.setWormSize(size);
        worm.moveTo(pos);
        if (source.getPlayer() != null) worm.setAggroTargetEntity(source.getPlayer());
        level.addFreshEntity(worm);
        worm.playSpawnSound();
        source.sendSuccess(() -> Component.translatable("commands.dune_worms.spawned", size.getSerializedName(),
                (int) pos.x, (int) pos.y, (int) pos.z), true);
        return 1;
    }

    /** Opens a funnel without a worm; the result tells whether the place lets the sand move. */
    private static int sink(CommandContext<CommandSourceStack> context) throws CommandSyntaxException {
        WormSize size = WormSize.byName(StringArgumentType.getString(context, "size"));
        if (size == null) throw UNKNOWN_SIZE.create();
        ServerLevel level = context.getSource().getLevel();
        boolean opened = SandSink.get(level).open(level, Vec3Argument.getVec3(context, "pos"), size.scale);
        context.getSource().sendSuccess(() -> Component.literal("sand funnel: " + (opened ? "opened" : "refused") + ", " + SandSink.get(level).count() + " active"), false);
        return opened ? 1 : 0;
    }

    /** A still, harmless worm lying on the ground, its mouth towards whoever types the command. */
    private static int pose(CommandContext<CommandSourceStack> context, Vec3 pos) throws CommandSyntaxException {
        CommandSourceStack source = context.getSource();
        ServerLevel level = source.getLevel();
        WormSize size = WormSize.byName(StringArgumentType.getString(context, "size"));
        if (size == null) throw UNKNOWN_SIZE.create();

        Vec3 away = Vec3.directionFromRotation(0, source.getRotation().y);
        if (pos == null) {
            Vec3 front = source.getPosition().add(away.scale(12 * Math.max(1, size.scale)));
            pos = new Vec3(front.x, level.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, BlockPos.containing(front).getX(), BlockPos.containing(front).getZ()), front.z);
        }
        double length = WormChainEntity.ADULT_SEGMENT_LENGTH * size.scale;
        Vec3 scale = new Vec3(7.5, 7.5, 5).scale(size.scale);
        for (int i = 0; i <= POSED_SEGMENTS; i++) {
            WormSegment segment = i == 0 ? new WormHeadSegment(ModEntities.WORM_HEAD_SEGMENT.get(), level) : new WormSegment(ModEntities.WORM_SEGMENT.get(), level);
            segment.setPosed(true);
            segment.setLength((float) length);
            segment.setDirectionVector(away.scale(-1));
            segment.setUpVector(new Vec3(0, 1, 0));
            segment.setVisualScale(scale);
            segment.moveTo(pos.add(away.scale(length * i)));
            level.addFreshEntity(segment);
        }
        Vec3 at = pos;
        source.sendSuccess(() -> Component.translatable("commands.dune_worms.posed", size.getSerializedName(),
                (int) at.x, (int) at.y, (int) at.z), true);
        return 1;
    }

    /** Removes the still worms that are loaded in this dimension. */
    private static int unpose(CommandContext<CommandSourceStack> context) {
        List<WormSegment> posed = new ArrayList<>();
        for (Entity entity : context.getSource().getLevel().getAllEntities())
            if (entity instanceof WormSegment segment && segment.isPosed()) posed.add(segment);
        posed.forEach(Entity::discard);
        int worms = posed.size() / (POSED_SEGMENTS + 1);
        context.getSource().sendSuccess(() -> Component.translatable("commands.dune_worms.unposed", worms), true);
        return worms;
    }
}
