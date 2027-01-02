package fr.dune.ships;

import dev.ryanhcode.sable.Sable;
import dev.ryanhcode.sable.api.SubLevelAssemblyHelper;
import dev.ryanhcode.sable.api.sublevel.ServerSubLevelContainer;
import dev.ryanhcode.sable.api.sublevel.SubLevelContainer;
import dev.ryanhcode.sable.companion.math.BoundingBox3d;
import dev.ryanhcode.sable.companion.math.BoundingBox3dc;
import dev.ryanhcode.sable.companion.math.BoundingBox3i;
import dev.ryanhcode.sable.companion.math.BoundingBox3ic;
import dev.ryanhcode.sable.sublevel.ServerSubLevel;
import dev.ryanhcode.sable.sublevel.storage.SubLevelRemovalReason;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.HolderGetter;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.ListTag;
import net.minecraft.nbt.NbtUtils;
import net.minecraft.nbt.Tag;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.Container;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.Rotation;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import net.minecraft.world.level.levelgen.structure.templatesystem.StructureTemplate;
import net.minecraft.world.phys.AABB;
import net.neoforged.neoforge.capabilities.Capabilities;
import net.neoforged.neoforge.common.util.BlockSnapshot;
import net.neoforged.neoforge.event.EventHooks;
import net.neoforged.neoforge.fluids.capability.IFluidHandler;
import net.neoforged.neoforge.items.IItemHandler;
import org.jetbrains.annotations.Nullable;

/** Kit to ship, and ship to kit. */
public final class ShipBuilder {
    /** On uneven ground the ship unfolds up to this much higher, and settles by itself. */
    private static final int MAX_RAISE = 8;
    private static final int FLAGS = Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE | Block.UPDATE_SUPPRESS_DROPS;

    private ShipBuilder() {
    }

    /** Helm is null when refused; the message then says why. */
    public record Result(@Nullable HelmBlockEntity helm, Component message) {
        static Result refused(String key, Object... args) {
            return new Result(null, Component.translatable("message.dune_ships." + key, args)
                    .withStyle(net.minecraft.ChatFormatting.RED));
        }
    }

    private record Part(BlockPos pos, BlockState state) {
    }

    /** Blocks of the structure, turned, with the helm added. Read again each time: this is rare. */
    @Nullable
    private static List<Part> parts(ServerLevel level, ShipDefinition def, Rotation rotation) {
        return parts(level, def.structure(), def.helm(), rotation);
    }

    @Nullable
    private static List<Part> parts(ServerLevel level, ResourceLocation structure, BlockPos helm, Rotation rotation) {
        Optional<StructureTemplate> template = level.getStructureManager().get(structure);
        if (template.isEmpty()) {
            return null;
        }
        CompoundTag tag = template.get().save(new CompoundTag());
        ListTag palette = tag.contains("palettes", Tag.TAG_LIST) ? tag.getList("palettes", Tag.TAG_LIST).getList(0)
                : tag.getList("palette", Tag.TAG_COMPOUND);
        HolderGetter<Block> blocks = level.holderLookup(Registries.BLOCK);
        List<BlockState> states = new ArrayList<>();
        for (int i = 0; i < palette.size(); i++) {
            states.add(NbtUtils.readBlockState(blocks, palette.getCompound(i)).rotate(rotation));
        }
        List<Part> parts = new ArrayList<>();
        for (Tag entry : tag.getList("blocks", Tag.TAG_COMPOUND)) {
            CompoundTag block = (CompoundTag) entry;
            ListTag at = block.getList("pos", Tag.TAG_INT);
            BlockPos pos = new BlockPos(at.getInt(0), at.getInt(1), at.getInt(2));
            BlockState state = states.get(block.getInt("state"));
            if (!state.isAir() && !state.is(Blocks.STRUCTURE_VOID) && !pos.equals(helm)) {
                parts.add(new Part(pos.rotate(rotation), state));
            }
        }
        parts.add(new Part(helm.rotate(rotation), DuneShips.HELM.get().defaultBlockState()
                .setValue(HelmBlock.FACING, rotation.rotate(Direction.NORTH))));
        return parts;
    }

    private static Rotation rotation(Direction front) {
        return switch (front) {
            case EAST -> Rotation.CLOCKWISE_90;
            case SOUTH -> Rotation.CLOCKWISE_180;
            case WEST -> Rotation.COUNTERCLOCKWISE_90;
            default -> Rotation.NONE;
        };
    }

    /**
     * Unfolds a ship ahead of {@code ground}, its front pointing away.
     *
     * @param ground lowest free block, at the stern of the ship
     * @param player whose rights count, or null for the command
     */
    public static Result deploy(ServerLevel level, ResourceLocation ship, BlockPos ground, Direction front, int fuel,
                                @Nullable ServerPlayer player) {
        ShipDefinition def = level.registryAccess().registryOrThrow(ShipDefinition.REGISTRY).get(ship);
        List<Part> parts = def == null ? null : parts(level, def, rotation(front));
        if (parts == null) {
            DuneShips.LOGGER.error("Ship {} has no definition or no structure", ship);
            return Result.refused("unknown", ship.toString());
        }
        if (Sable.HELPER.getContaining(level, ground) != null) {
            return Result.refused("ground");
        }

        BoundingBox shape = BoundingBox.encapsulatingPositions(parts.stream().map(Part::pos).toList()).orElseThrow();
        int minX = switch (front) {
            case EAST -> ground.getX() + 2;
            case WEST -> ground.getX() - 1 - shape.getXSpan();
            default -> ground.getX() - shape.getXSpan() / 2;
        };
        int minZ = switch (front) {
            case SOUTH -> ground.getZ() + 2;
            case NORTH -> ground.getZ() - 1 - shape.getZSpan();
            default -> ground.getZ() - shape.getZSpan() / 2;
        };
        BoundingBox box = new BoundingBox(minX, ground.getY(), minZ, minX + shape.getXSpan() - 1,
                ground.getY() + shape.getYSpan() - 1, minZ + shape.getZSpan() - 1);
        Result refused = checkPlace(level, box, player);
        if (refused != null) {
            return refused;
        }
        int raise = freeHeight(level, box);
        if (raise < 0) {
            return Result.refused("no_room", shape.getXSpan(), shape.getYSpan(), shape.getZSpan());
        }
        box = box.moved(0, raise, 0);
        BoundingBox3d space = new BoundingBox3d(box.minX(), box.minY(), box.minZ(), box.maxX() + 1, box.maxY() + 1,
                box.maxZ() + 1);
        if (Sable.HELPER.getAllIntersecting(level, space).iterator().hasNext()) {
            return Result.refused("other_ship");
        }
        if (!level.getEntitiesOfClass(LivingEntity.class, AABB.of(box)).isEmpty()) {
            return Result.refused("someone");
        }
        return assemble(level, ship, def, parts, box, shape, rotation(front), fuel);
    }

    @Nullable
    private static Result checkPlace(ServerLevel level, BoundingBox box, @Nullable ServerPlayer player) {
        if (box.maxY() + MAX_RAISE >= level.getMaxBuildHeight() || box.minY() < level.getMinBuildHeight()) {
            return Result.refused("height");
        }
        if (Protection.overSpaceport(level, box)) {
            return Result.refused("spaceport");
        }
        for (int cx = box.minX() >> 4; cx <= box.maxX() >> 4; cx++) {
            for (int cz = box.minZ() >> 4; cz <= box.maxZ() >> 4; cz++) {
                BlockPos pos = new BlockPos(Math.clamp(cx * 16 + 8, box.minX(), box.maxX()), box.minY(),
                        Math.clamp(cz * 16 + 8, box.minZ(), box.maxZ()));
                if (!level.isPositionEntityTicking(pos) || !level.getWorldBorder().isWithinBounds(pos)) {
                    return Result.refused("not_loaded");
                }
                if (Protection.inColony(level, pos)) {
                    return Result.refused("colony");
                }
                // land claims answer through the usual placing event
                if (player != null && EventHooks.onBlockPlace(player,
                        BlockSnapshot.create(level.dimension(), level, pos), Direction.UP)) {
                    return Result.refused("claimed");
                }
            }
        }
        return null;
    }

    /** How much higher the whole box is free, or -1. */
    private static int freeHeight(ServerLevel level, BoundingBox box) {
        int free = 0;
        BlockPos.MutableBlockPos pos = new BlockPos.MutableBlockPos();
        for (int y = 0; y < box.getYSpan() + MAX_RAISE; y++) {
            free = layerFree(level, box, box.minY() + y, pos) ? free + 1 : 0;
            if (free == box.getYSpan()) {
                return y + 1 - free;
            }
            if (free == 0 && y >= MAX_RAISE) {
                return -1;
            }
        }
        return -1;
    }

    private static boolean layerFree(ServerLevel level, BoundingBox box, int y, BlockPos.MutableBlockPos pos) {
        for (int x = box.minX(); x <= box.maxX(); x++) {
            for (int z = box.minZ(); z <= box.maxZ(); z++) {
                BlockState state = level.getBlockState(pos.set(x, y, z));
                if (!state.isAir() && (!state.canBeReplaced() || !state.getFluidState().isEmpty()
                        || state.hasBlockEntity())) {
                    return false;
                }
            }
        }
        return true;
    }

    private static Result assemble(ServerLevel level, ResourceLocation ship, ShipDefinition def, List<Part> parts,
                                   BoundingBox box, BoundingBox shape, Rotation rotation, int fuel) {
        BlockPos origin = new BlockPos(box.minX() - shape.minX(), box.minY() - shape.minY(),
                box.minZ() - shape.minZ());
        BlockPos helmLocal = def.helm().rotate(rotation);
        BlockPos seat = def.pilotSeat().rotate(rotation).subtract(helmLocal);
        BlockPos helmPos = origin.offset(helmLocal);
        BlockPos anchor = box.getCenter();
        List<BlockPos> placed = new ArrayList<>(parts.size());
        ServerSubLevel craft;
        try {
            for (Part part : parts) {
                BlockPos pos = origin.offset(part.pos);
                placed.add(pos);
                level.setBlock(pos, part.state, FLAGS);
            }
            if (!(level.getBlockEntity(helmPos) instanceof HelmBlockEntity helm)) {
                throw new IllegalStateException("no helm at " + helmPos);
            }
            helm.setup(ship, seat, Math.min(fuel, def.tank()));
            craft = SubLevelAssemblyHelper.assembleBlocks(level, anchor, placed, BoundingBox3i.from(placed));
        } catch (RuntimeException e) {
            DuneShips.LOGGER.error("Ship {} could not be assembled at {}", ship, box, e);
            for (int i = 0; i < placed.size(); i++) {
                if (level.getBlockState(placed.get(i)).is(parts.get(i).state.getBlock())) {
                    level.setBlock(placed.get(i), Blocks.AIR.defaultBlockState(), FLAGS);
                }
            }
            return Result.refused("failed");
        }
        craft.setName(ship.getPath());
        BlockPos plotHelm = craft.getPlot().getCenterBlock().offset(helmPos.subtract(anchor));
        if (!(level.getBlockEntity(plotHelm) instanceof HelmBlockEntity helm)) {
            DuneShips.LOGGER.error("Ship {} lost its helm in the assembly", ship);
            return Result.refused("failed");
        }
        return new Result(helm, Component.translatable("message.dune_ships.deployed", ShipDefinition.name(ship)));
    }

    // ---------- packing ----------

    static void packFor(HelmBlockEntity helm, ServerPlayer player) {
        ItemStack[] kit = new ItemStack[1];
        Component refusal = pack(helm, player, kit);
        if (refusal != null) {
            player.displayClientMessage(refusal, false);
            return;
        }
        if (!player.getInventory().add(kit[0])) {
            player.drop(kit[0], false);
        }
        player.displayClientMessage(Component.translatable("message.dune_ships.packed", kit[0].getHoverName()), false);
    }

    /** Folds the ship into {@code kit[0]}, or changes nothing and says why. */
    @Nullable
    static Component pack(HelmBlockEntity helm, @Nullable ServerPlayer player, ItemStack[] kit) {
        ServerSubLevel craft = helm.craft();
        ShipDefinition def = helm.definition();
        ResourceLocation ship = helm.ship();
        if (craft == null || def == null || ship == null) {
            return Result.refused("unknown", String.valueOf(ship)).message();
        }
        ServerLevel level = craft.getLevel();
        if (!helm.landed()) {
            return Result.refused("not_landed").message();
        }
        if (helm.cargo() != null) {
            return Result.refused("laden").message();
        }
        for (Entity entity : passengers(craft)) {
            if (entity != player) {
                return Result.refused("aboard", entity.getDisplayName()).message();
            }
        }
        Component content = content(level, craft);
        if (content != null) {
            return content;
        }
        int[] changes = changes(level, craft, helm, def);
        if (changes == null || changes[0] > 0 || changes[1] > 0) {
            return Result.refused("changed", changes == null ? 0 : changes[0], changes == null ? 0 : changes[1])
                    .message();
        }

        ServerSubLevelContainer container = SubLevelContainer.getContainer(level);
        if (container == null) {
            return Result.refused("failed").message();
        }
        kit[0] = DuneShips.kit(ship, helm.fuel());
        container.removeSubLevel(craft, SubLevelRemovalReason.REMOVED);
        if (player != null) {
            // the deck goes away under the feet of the one who folds it
            player.resetFallDistance();
            player.addEffect(new MobEffectInstance(MobEffects.SLOW_FALLING, 100, 0, false, false));
        }
        return null;
    }

    static boolean holds(ServerSubLevel craft, Entity entity) {
        return Sable.HELPER.getTrackingOrVehicleSubLevel(entity) == craft;
    }

    /** Players and creatures standing or sitting in the ship. */
    static List<Entity> passengers(ServerSubLevel craft) {
        BoundingBox3dc box = craft.boundingBox();
        List<Entity> aboard = craft.getLevel().players().stream()
                .filter(p -> holds(craft, p))
                .collect(Collectors.toCollection(ArrayList::new));
        AABB around = new AABB(box.minX(), box.minY(), box.minZ(), box.maxX(), box.maxY(), box.maxZ()).inflate(1);
        for (LivingEntity entity : craft.getLevel().getEntitiesOfClass(LivingEntity.class, around)) {
            if (!aboard.contains(entity) && holds(craft, entity)) {
                aboard.add(entity);
            }
        }
        return aboard;
    }

    /** Anything kept in or hung on the ship. */
    @Nullable
    private static Component content(ServerLevel level, ServerSubLevel craft) {
        for (var holder : craft.getPlot().getLoadedChunks()) {
            for (Map.Entry<BlockPos, BlockEntity> entry : holder.getChunk().getBlockEntities().entrySet()) {
                if (!(entry.getValue() instanceof HelmBlockEntity) && !isEmpty(level, entry.getValue())) {
                    return Result.refused("not_empty",
                            entry.getValue().getBlockState().getBlock().getName()).message();
                }
            }
        }
        BoundingBox3ic plot = craft.getPlot().getBoundingBox();
        AABB inside = new AABB(plot.minX(), plot.minY(), plot.minZ(), plot.maxX() + 1, plot.maxY() + 1,
                plot.maxZ() + 1).inflate(1);
        for (Entity entity : level.getEntities((Entity) null, inside)) {
            // seats without a rider vanish by themselves
            if (!BuiltInRegistries.ENTITY_TYPE.getKey(entity.getType()).getPath().equals("seat")
                    && Sable.HELPER.getContaining(entity) == craft) {
                return Result.refused("not_empty", entity.getDisplayName()).message();
            }
        }
        return null;
    }

    private static boolean isEmpty(ServerLevel level, BlockEntity entity) {
        if (entity instanceof Container container && !container.isEmpty()) {
            return false;
        }
        BlockPos pos = entity.getBlockPos();
        IItemHandler items = level.getCapability(Capabilities.ItemHandler.BLOCK, pos, null);
        for (int i = 0; items != null && i < items.getSlots(); i++) {
            if (!items.getStackInSlot(i).isEmpty()) {
                return false;
            }
        }
        IFluidHandler fluids = level.getCapability(Capabilities.FluidHandler.BLOCK, pos, null);
        for (int i = 0; fluids != null && i < fluids.getTanks(); i++) {
            if (!fluids.getFluidInTank(i).isEmpty()) {
                return false;
            }
        }
        // campfires, lecterns and the like keep items without being containers
        CompoundTag tag = entity.saveWithoutMetadata(level.registryAccess());
        return tag.getList("Items", Tag.TAG_COMPOUND).isEmpty() && !tag.contains("Book") && !tag.contains("LootTable");
    }

    /**
     * Blocks missing from the ship, and blocks added to it, against the hull it is closest to: the present one, or an
     * earlier one for a ship built before the hull changed.
     */
    private static int @Nullable [] changes(ServerLevel level, ServerSubLevel craft, HelmBlockEntity helm,
                                            ShipDefinition def) {
        int[] best = changes(level, craft, helm, def.structure(), def.helm());
        for (ShipDefinition.Design old : def.previous()) {
            if (best != null && best[0] + best[1] == 0) {
                break;
            }
            int[] found = changes(level, craft, helm, old.structure(), old.helm());
            if (found != null && (best == null || found[0] + found[1] < best[0] + best[1])) {
                best = found;
            }
        }
        return best;
    }

    private static int @Nullable [] changes(ServerLevel level, ServerSubLevel craft, HelmBlockEntity helm,
                                            ResourceLocation structure, BlockPos helmLocal) {
        Rotation rotation = rotation(helm.getBlockState().getValue(HelmBlock.FACING));
        List<Part> parts = parts(level, structure, helmLocal, rotation);
        if (parts == null) {
            return null;
        }
        BlockPos origin = helm.getBlockPos().subtract(helmLocal.rotate(rotation));
        int missing = 0;
        for (Part part : parts) {
            if (!same(part.state, level.getBlockState(origin.offset(part.pos)))) {
                missing++;
            }
        }
        BoundingBox3ic plot = craft.getPlot().getBoundingBox();
        int present = 0;
        for (BlockPos pos : BlockPos.betweenClosed(plot.minX(), plot.minY(), plot.minZ(),
                plot.maxX(), plot.maxY(), plot.maxZ())) {
            if (!level.getBlockState(pos).isAir()) {
                present++;
            }
        }
        return new int[] {missing, Math.max(0, present - (parts.size() - missing))};
    }

    /** Same block; seats may have been dyed. */
    private static boolean same(BlockState wanted, BlockState found) {
        return found.is(wanted.getBlock()) || isSeat(wanted) && isSeat(found);
    }

    private static boolean isSeat(BlockState state) {
        return BuiltInRegistries.BLOCK.getKey(state.getBlock()).getPath().endsWith("_seat");
    }
}
