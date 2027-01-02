package fr.dune.ships;

import dev.ryanhcode.sable.Sable;
import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.FloatArgumentType;
import com.mojang.brigadier.arguments.IntegerArgumentType;
import com.mojang.brigadier.arguments.StringArgumentType;
import com.mojang.brigadier.builder.RequiredArgumentBuilder;
import com.mojang.brigadier.context.CommandContext;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import com.mojang.brigadier.exceptions.SimpleCommandExceptionType;
import dev.ryanhcode.sable.api.block.BlockEntitySubLevelActor;
import dev.ryanhcode.sable.api.physics.handle.RigidBodyHandle;
import dev.ryanhcode.sable.api.sublevel.ServerSubLevelContainer;
import dev.ryanhcode.sable.api.sublevel.SubLevelContainer;
import dev.ryanhcode.sable.sublevel.ServerSubLevel;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.commands.SharedSuggestionProvider;
import net.minecraft.commands.arguments.ResourceLocationArgument;
import net.minecraft.commands.arguments.coordinates.BlockPosArgument;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import net.minecraft.world.phys.AABB;
import org.joml.Vector3d;
import org.joml.Vector3dc;

/** Operator commands, for tests and repairs; plain English like the other test commands. */
final class ShipCommands {
    private ShipCommands() {
    }

    static void register(CommandDispatcher<CommandSourceStack> dispatcher) {
        dispatcher.register(Commands.literal("dune_ship").requires(s -> s.hasPermission(2))
                .then(Commands.literal("list").executes(ShipCommands::list))
                .then(Commands.literal("spawn").then(Commands.argument("ship", ResourceLocationArgument.id())
                        .suggests((c, b) -> SharedSuggestionProvider.suggestResource(c.getSource().registryAccess()
                                .registryOrThrow(ShipDefinition.REGISTRY).keySet(), b))
                        .executes(c -> spawn(c, BlockPos.containing(c.getSource().getPosition())))
                        .then(Commands.argument("pos", BlockPosArgument.blockPos())
                                .executes(c -> spawn(c, BlockPosArgument.getLoadedBlockPos(c, "pos"))))))
                .then(Commands.literal("info").then(id().executes(ShipCommands::info)))
                .then(Commands.literal("riders").then(id().executes(ShipCommands::riders)))
                .then(Commands.literal("pack").then(id().executes(ShipCommands::pack)))
                .then(Commands.literal("hook").then(id().then(Commands.argument("from", BlockPosArgument.blockPos())
                        .then(Commands.argument("to", BlockPosArgument.blockPos()).executes(c -> hook(c, false))
                                .then(Commands.literal("winch").executes(c -> hook(c, true)))))))
                .then(Commands.literal("rehook").then(id().executes(ShipCommands::rehook)))
                .then(Commands.literal("unhook").then(id().executes(ShipCommands::unhook)))
                .then(Commands.literal("board").then(id().executes(ShipCommands::board)))
                .then(Commands.literal("fuel").then(id().then(Commands.argument("percent",
                        IntegerArgumentType.integer(0, 100)).executes(ShipCommands::fuel))))
                .then(Commands.literal("drive").then(id().then(axis("forward").then(axis("turn").then(axis("up")
                        .then(Commands.argument("seconds", FloatArgumentType.floatArg(0, 600))
                                .executes(ShipCommands::drive))))))));
    }

    private static RequiredArgumentBuilder<CommandSourceStack, String> id() {
        return Commands.argument("id", StringArgumentType.word()).suggests((c, b) -> SharedSuggestionProvider.suggest(
                helms(c.getSource()).stream().map(ShipCommands::shortId), b));
    }

    private static RequiredArgumentBuilder<CommandSourceStack, Float> axis(String name) {
        return Commands.argument(name, FloatArgumentType.floatArg(-1, 1));
    }

    // ---------- finding ships: all loaded ones, on command only ----------

    private static List<HelmBlockEntity> helms(CommandSourceStack source) {
        List<HelmBlockEntity> helms = new ArrayList<>();
        for (ServerLevel level : source.getServer().getAllLevels()) {
            ServerSubLevelContainer container = SubLevelContainer.getContainer(level);
            if (container == null) {
                continue;
            }
            for (ServerSubLevel craft : container.getAllSubLevels()) {
                for (BlockEntitySubLevelActor actor : craft.getPlot().getBlockEntityActors()) {
                    if (actor instanceof HelmBlockEntity helm && helm.craft() != null) {
                        helms.add(helm);
                    }
                }
            }
        }
        return helms;
    }

    private static String shortId(HelmBlockEntity helm) {
        ServerSubLevel craft = helm.craft();
        return craft == null ? "" : craft.getUniqueId().toString().substring(0, 8);
    }

    private static HelmBlockEntity find(CommandContext<CommandSourceStack> context) throws CommandSyntaxException {
        String id = StringArgumentType.getString(context, "id");
        return helms(context.getSource()).stream().filter(helm -> shortId(helm).equals(id)).findFirst()
                .orElseThrow(() -> error("No loaded ship " + id));
    }

    private static CommandSyntaxException error(String text) {
        return new SimpleCommandExceptionType(Component.literal(text)).create();
    }

    private static void say(CommandContext<CommandSourceStack> context, String format, Object... args) {
        String text = String.format(Locale.ROOT, format, args);
        context.getSource().sendSuccess(() -> Component.literal(text), false);
    }

    // ---------- commands ----------

    private static int list(CommandContext<CommandSourceStack> context) {
        List<HelmBlockEntity> helms = helms(context.getSource());
        say(context, "%d loaded ship(s)", helms.size());
        for (HelmBlockEntity helm : helms) {
            Vector3dc pos = helm.craft().logicalPose().position();
            say(context, "%s %s in %s at %.1f %.1f %.1f, %s", shortId(helm), helm.ship(),
                    helm.craft().getLevel().dimension().location(), pos.x(), pos.y(), pos.z(),
                    helm.landed() ? "landed" : "in the air");
        }
        return helms.size();
    }

    private static int spawn(CommandContext<CommandSourceStack> context, BlockPos pos) throws CommandSyntaxException {
        CommandSourceStack source = context.getSource();
        ResourceLocation ship = ResourceLocationArgument.getId(context, "ship");
        if (ship.getNamespace().equals(ResourceLocation.DEFAULT_NAMESPACE)) {
            ship = DuneShips.id(ship.getPath());
        }
        Direction front = source.getEntity() == null ? Direction.NORTH : source.getEntity().getDirection();
        ShipBuilder.Result result = ShipBuilder.deploy(source.getLevel(), ship, pos, front, Integer.MAX_VALUE, null);
        if (result.helm() == null) {
            throw new SimpleCommandExceptionType(result.message()).create();
        }
        say(context, "%s unfolded, id %s, front %s", ship, shortId(result.helm()), front);
        return 1;
    }

    private static int info(CommandContext<CommandSourceStack> context) throws CommandSyntaxException {
        HelmBlockEntity helm = find(context);
        ServerSubLevel craft = helm.craft();
        RigidBodyHandle handle = RigidBodyHandle.of(craft);
        Vector3dc pos = craft.logicalPose().position();
        Vector3d velocity = handle == null ? new Vector3d() : handle.getLinearVelocity(new Vector3d());
        Vector3d spin = handle == null ? new Vector3d() : handle.getAngularVelocity(new Vector3d());
        Vector3d top = craft.logicalPose().transformNormal(new Vector3d(0, 1, 0), new Vector3d()).normalize();
        Direction front = helm.getBlockState().getValue(HelmBlock.FACING);
        Vector3d nose = craft.logicalPose().transformNormal(
                new Vector3d(front.getStepX(), 0, front.getStepZ()), new Vector3d());
        say(context, "%s %s: %s, %s", shortId(helm), helm.ship(), helm.landed() ? "landed" : "in the air", helm.wingState());
        say(context, "position %.2f %.2f %.2f, bottom %.2f, heading %.0f deg", pos.x(), pos.y(), pos.z(),
                craft.boundingBox().minY(), Math.toDegrees(Math.atan2(-nose.x, nose.z)));
        say(context, "speed %.2f m/s (%.2f %.2f %.2f), turning %.1f deg/s, tilt %.1f deg", velocity.length(),
                velocity.x, velocity.y, velocity.z, Math.toDegrees(spin.y),
                Math.toDegrees(Math.acos(Math.clamp(top.y, -1.0, 1.0))));
        say(context, "mass %.0f, fuel %d of %d", craft.getMassTracker().getMass(), helm.fuel(),
                helm.definition() == null ? 0 : helm.definition().tank());
        if (helm.cargo() != null) {
            ServerSubLevel load = helm.cargo().craft(craft.getLevel());
            Vector3d off = load == null ? null : new Vector3d(load.logicalPose().position()).sub(pos);
            say(context, load == null ? "cargo not loaded" : "cargo at %.2f %.2f %.2f from the ship, bottom %.2f",
                    load == null ? new Object[0] : new Object[] {off.x, off.y, off.z, load.boundingBox().minY()});
            if (load != null) {
                Vector3d upward = load.logicalPose().transformNormal(new Vector3d(0, 1, 0), new Vector3d());
                say(context, "cargo mass %.0f, tilt %.1f deg, %.2f off its place, %s", load.getMassTracker().getMass(),
                        Math.toDegrees(Math.acos(Math.clamp(upward.y, -1.0, 1.0))), helm.cargo().off(craft, load),
                        helm.cargo().winching() ? "on its way up" : "tied");
            }
        }
        ServerPlayer pilot = helm.pilot();
        List<Entity> aboard = ShipBuilder.passengers(craft);
        say(context, "pilot %s, %d aboard: %s", pilot == null ? "none" : pilot.getScoreboardName(), aboard.size(),
                aboard.stream().map(Entity::getScoreboardName).collect(Collectors.joining(", ")));
        return 1;
    }

    /** Where everybody near the ship is, counted from the helm in the frame of the ship: a still passenger keeps the same numbers. */
    private static int riders(CommandContext<CommandSourceStack> context) throws CommandSyntaxException {
        HelmBlockEntity helm = find(context);
        ServerSubLevel craft = helm.craft();
        var box = craft.boundingBox();
        AABB around = new AABB(box.minX(), box.minY(), box.minZ(), box.maxX(), box.maxY(), box.maxZ()).inflate(3);
        List<Entity> near = new ArrayList<>(ShipBuilder.passengers(craft));
        for (LivingEntity entity : craft.getLevel().getEntitiesOfClass(LivingEntity.class, around)) {
            if (!near.contains(entity)) {
                near.add(entity);
            }
        }
        BlockPos zero = helm.getBlockPos();
        Vector3d wheel = craft.logicalPose().transformPosition(new Vector3d(zero.getX(), zero.getY(), zero.getZ()), new Vector3d());
        say(context, "helm %.3f %.3f %.3f;", wheel.x, wheel.y, wheel.z);
        for (Entity entity : near) {
            // somebody in a seat is already counted in the blocks of the ship
            Vector3d at = new Vector3d(entity.getX(), entity.getY(), entity.getZ());
            if (Sable.HELPER.getContaining(craft.getLevel(), at) != craft) {
                craft.logicalPose().transformPositionInverse(at);
            }
            say(context, "%s %.3f %.3f %.3f %s %s %s;", entity.getScoreboardName(), at.x - zero.getX(), at.y - zero.getY(),
                    at.z - zero.getZ(), entity.isPassenger() ? "seated" : "standing",
                    ShipBuilder.holds(craft, entity) ? "aboard" : "loose", entity.onGround() ? "on_floor" : "in_air");
        }
        return near.size();
    }

    private static int drive(CommandContext<CommandSourceStack> context) throws CommandSyntaxException {
        HelmBlockEntity helm = find(context);
        float seconds = FloatArgumentType.getFloat(context, "seconds");
        helm.order(FloatArgumentType.getFloat(context, "forward"), FloatArgumentType.getFloat(context, "turn"),
                FloatArgumentType.getFloat(context, "up"), Math.max(1, Math.round(seconds * 20)));
        say(context, "%s obeys for %.1f s", shortId(helm), seconds);
        return 1;
    }

    private static int hook(CommandContext<CommandSourceStack> context, boolean winch) throws CommandSyntaxException {
        HelmBlockEntity helm = find(context);
        ServerSubLevel craft = helm.craft();
        BoundingBox box = BoundingBox.fromCorners(BlockPosArgument.getLoadedBlockPos(context, "from"),
                BlockPosArgument.getLoadedBlockPos(context, "to"));
        long start = System.nanoTime();
        ServerSubLevel load = Cargo.lift(craft.getLevel(), box);
        if (load == null) {
            throw error("Nothing to lift in this box");
        }
        long lifted = System.nanoTime();
        if (winch) {
            helm.winch(craft, load, "");
        } else {
            helm.hook(craft, load);
        }
        say(context, "%s holds %s, mass %.0f under a ship of %.0f, lifted in %.0f ms", shortId(helm),
                load.getUniqueId().toString().substring(0, 8), load.getMassTracker().getMass(),
                craft.getMassTracker().getMass(), (lifted - start) / 1.0E6);
        return 1;
    }

    /** Seats the player who runs it at the helm. */
    private static int board(CommandContext<CommandSourceStack> context) throws CommandSyntaxException {
        find(context).takeSeat(context.getSource().getPlayerOrException(), null);
        return 1;
    }

    /** Hooks again what a carryall has set down whole, as the hook key does. */
    private static int rehook(CommandContext<CommandSourceStack> context) throws CommandSyntaxException {
        HelmBlockEntity helm = find(context);
        if (helm.cargo() != null) {
            throw error("This ship holds something already");
        }
        if (!Lifts.again(helm, helm.craft())) {
            throw error("Nothing set down under this ship");
        }
        say(context, "%s holds its load again", shortId(helm));
        return 1;
    }

    private static int unhook(CommandContext<CommandSourceStack> context) throws CommandSyntaxException {
        HelmBlockEntity helm = find(context);
        if (helm.cargo() == null) {
            throw error("This ship holds nothing");
        }
        helm.unhook();
        say(context, "%s let go of its cargo", shortId(helm));
        return 1;
    }

    private static int fuel(CommandContext<CommandSourceStack> context) throws CommandSyntaxException {
        HelmBlockEntity helm = find(context);
        helm.setFuel(IntegerArgumentType.getInteger(context, "percent"));
        say(context, "%s has %d units of fuel", shortId(helm), helm.fuel());
        return 1;
    }

    private static int pack(CommandContext<CommandSourceStack> context) throws CommandSyntaxException {
        HelmBlockEntity helm = find(context);
        String id = shortId(helm);
        ServerLevel level = helm.craft().getLevel();
        Vector3d pos = new Vector3d(helm.craft().logicalPose().position());
        ServerPlayer player = context.getSource().getPlayer();
        ItemStack[] kit = new ItemStack[1];
        Component refusal = ShipBuilder.pack(helm, player, kit);
        if (refusal != null) {
            throw new SimpleCommandExceptionType(refusal).create();
        }
        if (player == null) {
            level.addFreshEntity(new ItemEntity(level, pos.x, pos.y, pos.z, kit[0]));
        } else if (!player.getInventory().add(kit[0])) {
            player.drop(kit[0], false);
        }
        say(context, "%s packed", id);
        return 1;
    }
}
