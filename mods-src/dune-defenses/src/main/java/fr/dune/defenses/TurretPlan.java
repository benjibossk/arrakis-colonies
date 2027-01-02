package fr.dune.defenses;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonParser;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.function.Predicate;
import net.minecraft.commands.arguments.blocks.BlockStateParser;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.world.level.block.Rotation;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.level.block.state.properties.Property;

/** The blocks a House turret is built from, turned with its control block. Made by tools/defenses_mod_plan.py. */
public final class TurretPlan {
    public static final List<String> HOUSES = List.of("atreides", "harkonnen");

    /** offset: from the control block. kept: taken out of the world while the turret is assembled. */
    public record Cell(BlockPos offset, int layer, BlockState state, boolean kept, boolean hatch, boolean strict) {
        public boolean matches(BlockState found) {
            return found.is(state.getBlock())
                    && (!strict || same(found, BlockStateProperties.AXIS) && same(found, BlockStateProperties.FACING));
        }

        private <T extends Comparable<T>> boolean same(BlockState found, Property<T> property) {
            return !state.hasProperty(property) || !found.hasProperty(property)
                    || state.getValue(property).equals(found.getValue(property));
        }
    }

    /** What is wrong with a build: the first block to fix, from the bottom, and how many there are. */
    public record Gap(Cell first, BlockState found, int count) {
    }

    private static final Map<Direction, List<TurretPlan>> PLANS = new EnumMap<>(Direction.class);

    public final List<Cell> cells;

    private TurretPlan(List<Cell> cells) {
        this.cells = cells;
    }

    public static synchronized TurretPlan of(int house, Direction facing) {
        return PLANS.computeIfAbsent(facing, side -> HOUSES.stream().map(name -> read(name, side)).toList()).get(house);
    }

    public static int quarters(Direction facing) {
        return (facing.get2DDataValue() + 2) & 3;
    }

    private static TurretPlan read(String house, Direction facing) {
        int quarters = quarters(facing);
        Rotation rotation = Rotation.values()[quarters];
        List<Cell> cells = new ArrayList<>();
        try (InputStream in = TurretPlan.class.getResourceAsStream("/dune_defenses/plans/" + house + ".json")) {
            for (JsonElement element : JsonParser.parseReader(new InputStreamReader(in, StandardCharsets.UTF_8))
                    .getAsJsonObject().getAsJsonArray("cells")) {
                JsonArray row = element.getAsJsonArray();
                int[] flat = TurretRules.rotate(row.get(0).getAsInt(), row.get(2).getAsInt(), quarters);
                int layer = row.get(1).getAsInt();
                String role = row.get(4).getAsString();
                BlockState state = BlockStateParser.parseForBlock(BuiltInRegistries.BLOCK.asLookup(),
                        row.get(3).getAsString(), false).blockState().rotate(rotation);
                cells.add(new Cell(new BlockPos(flat[0], layer - 2, flat[1]), layer, state,
                        !role.equals("base"), role.equals("door"), row.get(5).getAsBoolean()));
            }
        } catch (IOException | CommandSyntaxException e) {
            throw new IllegalStateException("Cannot read the turret plan " + house, e);
        }
        return new TurretPlan(List.copyOf(cells));
    }

    /** The blocks around the well, from the turntable up to the one under the doors. */
    public static boolean walled(Predicate<BlockPos> solid, BlockPos control) {
        BlockPos.MutableBlockPos at = new BlockPos.MutableBlockPos();
        for (int y = 1; y <= 8; y++) {
            for (int i = -2; i <= 2; i++) {
                if (!solid.test(at.setWithOffset(control, i, y, -3)) || !solid.test(at.setWithOffset(control, i, y, 3))
                        || !solid.test(at.setWithOffset(control, -3, y, i)) || !solid.test(at.setWithOffset(control, 3, y, i))) {
                    return false;
                }
            }
        }
        return true;
    }

    /** Null when everything is in place. */
    public Gap check(Function<BlockPos, BlockState> world, BlockPos control) {
        Cell first = null;
        BlockState found = null;
        int count = 0;
        for (Cell cell : cells) {
            BlockState state = world.apply(control.offset(cell.offset));
            if (!cell.matches(state)) {
                count++;
                if (first == null) {
                    first = cell;
                    found = state;
                }
            }
        }
        return first == null ? null : new Gap(first, found, count);
    }
}
