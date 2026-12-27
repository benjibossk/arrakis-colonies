package fr.dune.worms.craft;

import com.mojang.logging.LogUtils;
import dev.ryanhcode.sable.Sable;
import dev.ryanhcode.sable.api.sublevel.SubLevelContainer;
import dev.ryanhcode.sable.companion.math.BoundingBox3dc;
import dev.ryanhcode.sable.sublevel.ServerSubLevel;
import dev.ryanhcode.sable.sublevel.SubLevel;
import dev.ryanhcode.sable.sublevel.plot.PlotChunkHolder;
import fr.dune.worms.DuneWorms;
import java.lang.invoke.MethodHandle;
import java.lang.invoke.MethodHandles;
import java.lang.invoke.MethodType;
import java.util.List;
import java.util.UUID;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.tags.TagKey;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.levelgen.Heightmap;
import org.jetbrains.annotations.Nullable;
import org.slf4j.Logger;

/** The only class that names Sable: {@link Crafts} calls it when Sable is there. Create is found by name, it may be absent. */
final class SableCrafts {
    private static final Logger LOGGER = LogUtils.getLogger();
    private static final TagKey<Block> SAND = TagKey.create(Registries.BLOCK, DuneWorms.id("heard_sand"));
    private static final ResourceLocation WHEEL = ResourceLocation.fromNamespaceAndPath("offroad", "wheel_mount");
    /** The ships of the pack: their helm, and the name of what a carryall lifts. */
    private static final String HOUSE_BLOCKS = "dune_ships", HOUSE_CARGO = "dune_cargo";

    /** Engines, shafts, propellers and wheels of Create all share this class. An overloaded shaft has no speed. */
    private static final MethodHandle SPEED = method("com.simibubi.create.content.kinetics.base.KineticBlockEntity", "getSpeed", float.class);
    /** Hot air burners and steam vents. */
    private static final MethodHandle GAS = method("dev.eriksonn.aeronautics.content.blocks.hot_air.BlockEntityLiftingGasProvider", "canOutputGas", boolean.class);

    private SableCrafts() {
    }

    @Nullable
    private static MethodHandle method(String owner, String name, Class<?> result) {
        try {
            Class<?> type = Class.forName(owner, false, SableCrafts.class.getClassLoader());
            return MethodHandles.publicLookup().findVirtual(type, name, MethodType.methodType(result));
        } catch (ReflectiveOperationException | LinkageError e) {
            LOGGER.warn("{} not found: the worm does not hear these engines", owner);
            return null;
        }
    }

    @Nullable
    private static SubLevel of(Player player) {
        if (!player.isPassenger()) return Sable.HELPER.getTrackingSubLevel(player);
        SubLevel seat = Sable.HELPER.getVehicleSubLevel(player);
        return seat != null ? seat : Sable.HELPER.getTrackingSubLevel(player.getRootVehicle());   // a horse on a deck
    }

    @Nullable
    static UUID craftOf(Player player) {
        SubLevel craft = of(player);
        return craft == null || craft.isRemoved() ? null : craft.getUniqueId();
    }

    /** Blocks per second over the ground, measured by Sable on every tick; getting on or off changes nothing to it. */
    static double speed(Player player) {
        return of(player) instanceof ServerSubLevel craft ? speed(craft) : 0;
    }

    private static double speed(ServerSubLevel craft) {
        return Math.hypot(craft.latestLinearVelocity.x, craft.latestLinearVelocity.z);
    }

    /** Null when the craft is gone. */
    @Nullable
    static Craft look(UUID id, @Nullable Craft last, List<ServerPlayer> aboard) {
        ServerSubLevel craft = find(id, aboard.isEmpty() ? last == null ? null : last.level() : aboard.get(0).serverLevel());
        if (craft == null || !(craft.getLevel() instanceof ServerLevel level)) return null;

        BoundingBox3dc box = craft.boundingBox();
        double x = (box.minX() + box.maxX()) / 2, z = (box.minZ() + box.maxZ()) / 2;
        double rx = (box.maxX() - box.minX()) * 0.4, rz = (box.maxZ() - box.minZ()) * 0.4;
        double[][] points = {{0, 0}, {rx, 0}, {-rx, 0}, {0, rz}, {0, -rz}};
        int ground = Integer.MIN_VALUE, sand = 0;
        for (double[] point : points) {
            int px = Mth.floor(x + point[0]), pz = Mth.floor(z + point[1]);
            if (!level.hasChunk(px >> 4, pz >> 4)) continue;
            int top = level.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, px, pz);
            ground = Math.max(ground, top);
            if (level.getBlockState(new BlockPos(px, top - 1, pz)).is(SAND)) sand++;
        }

        // high up there is nothing to hear: its blocks are only looked at close to the ground, and the first time
        boolean engine = false, wheels = false, house = last != null && last.house();
        double hull = ground == Integer.MIN_VALUE ? Double.POSITIVE_INFINITY : box.minY();
        if (last == null || CraftRules.height(hull, ground, true) <= CraftRules.LOW) {
            house = HOUSE_CARGO.equals(craft.getName());
            for (PlotChunkHolder holder : craft.getPlot().getLoadedChunks()) {
                for (BlockEntity block : holder.getChunk().getBlockEntities().values()) {
                    ResourceLocation type = BuiltInRegistries.BLOCK_ENTITY_TYPE.getKey(block.getType());
                    house |= type != null && HOUSE_BLOCKS.equals(type.getNamespace());
                    wheels |= WHEEL.equals(type);
                    engine = engine || runs(block);
                }
            }
        }
        double height = CraftRules.height(hull, ground, wheels);
        boolean onSand = CraftRules.onSand(sand, height);
        return new Craft(id, level, x, box.minY(), z, height, onSand, engine,
                CraftRules.rolling(house, onSand, height, speed(craft)), house, aboard);
    }

    @Nullable
    private static ServerSubLevel find(UUID id, @Nullable ServerLevel level) {
        if (level == null) return null;
        SubLevelContainer container = SubLevelContainer.getContainer(level);
        return container != null && container.getSubLevel(id) instanceof ServerSubLevel craft && !craft.isRemoved() ? craft : null;
    }

    private static boolean runs(BlockEntity block) {
        try {
            if (SPEED != null && SPEED.type().parameterType(0).isInstance(block)) return (float) SPEED.invoke(block) != 0;
            return GAS != null && GAS.type().parameterType(0).isInstance(block) && (boolean) GAS.invoke(block);
        } catch (Throwable e) {
            return false;
        }
    }
}
