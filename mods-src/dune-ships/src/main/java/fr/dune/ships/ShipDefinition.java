package fr.dune.ships;

import com.mojang.serialization.Codec;
import com.mojang.serialization.MapCodec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import java.util.List;
import java.util.Optional;
import net.minecraft.Util;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.StringRepresentable;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.phys.Vec3;

/**
 * One ship, read from {@code data/<namespace>/dune_ships/ship/<name>.json}. The front of the structure is north (-z).
 *
 * @param structure    structure file of the ship
 * @param helm         free position, inside the structure, where the helm goes
 * @param pilotSeat    seat, inside the structure, of the one who steers
 * @param mode         {@code fly}, or {@code hover} for a ground machine that follows the terrain
 * @param speed        top speed forward, in blocks per second
 * @param acceleration in blocks per second, per second
 * @param climb        in blocks per second
 * @param descend      in blocks per second
 * @param turn         in degrees per second
 * @param hoverHeight  height kept above the ground in {@code hover} mode, in blocks
 * @param tank         fuel units of a full tank
 * @param burn         fuel units burnt per tick when not landed
 * @param fuel         class of the engine in the fuel table: {@code ship}, or {@code shuttle} that also takes seed oil
 * @param house        House whose sworn players alone can craft the kit ({@link KitRecipe}); anyone may fly it
 * @param hook         can lift the cargo that the scripts offer ({@link Lifts})
 * @param parts        what moves on it, and its earlier hulls
 */
public record ShipDefinition(ResourceLocation structure, BlockPos helm, BlockPos pilotSeat, Mode mode, double speed,
                             double acceleration, double climb, double descend, double turn, double hoverHeight,
                             int tank, double burn, String fuel, Optional<String> house, boolean hook, Parts parts) {

    /** A hull and the place of its helm. */
    public record Design(ResourceLocation structure, BlockPos helm) {
        static final Codec<Design> CODEC = RecordCodecBuilder.create(i -> i.group(
                ResourceLocation.CODEC.fieldOf("structure").forGetter(Design::structure),
                BlockPos.CODEC.fieldOf("helm").forGetter(Design::helm)
        ).apply(i, Design::new));
    }

    /**
     * @param previous earlier hulls of this ship: one already built in a world still folds into its kit
     * @param wings    blades drawn by the clients; the ship then glides and dives ({@link WingFlight})
     * @param balloons drawn by the clients above a ship that carries a load ({@link fr.dune.ships.Balloons})
     */
    public record Parts(List<Design> previous, Optional<Wings> wings, Optional<Lift> balloons) {
        static final MapCodec<Parts> CODEC = RecordCodecBuilder.mapCodec(i -> i.group(
                Design.CODEC.listOf().optionalFieldOf("previous", List.of()).forGetter(Parts::previous),
                Wings.CODEC.optionalFieldOf("wings").forGetter(Parts::wings),
                Lift.CODEC.optionalFieldOf("balloons").forGetter(Parts::balloons)
        ).apply(i, Parts::new));
    }

    /**
     * Balloons that fill while a load is winched up and until it is put down. No collision, no blocks.
     *
     * @param canvas  texture of one gore
     * @param roots   where each comes out of the structure
     * @param length  height of a full one, and its greatest radius, in blocks
     * @param lean    how far its widest part stands aside from its root, away from the others
     * @param inflate seconds to fill, and to empty
     * @param cable   blocks of cable left between the hull and the load when it is up
     */
    public record Lift(ResourceLocation canvas, List<Vec3> roots, double length, double radius, double lean,
                       double inflate, double deflate, double cable) {
        static final Codec<Lift> CODEC = RecordCodecBuilder.create(i -> i.group(
                ResourceLocation.CODEC.fieldOf("canvas").forGetter(Lift::canvas),
                Vec3.CODEC.listOf(1, 8).fieldOf("roots").forGetter(Lift::roots),
                Codec.doubleRange(4, 120).fieldOf("length").forGetter(Lift::length),
                Codec.doubleRange(1, 40).fieldOf("radius").forGetter(Lift::radius),
                Codec.doubleRange(0, 40).optionalFieldOf("lean", 0.0).forGetter(Lift::lean),
                Codec.doubleRange(0.5, 60).optionalFieldOf("inflate", 4.0).forGetter(Lift::inflate),
                Codec.doubleRange(0.5, 60).optionalFieldOf("deflate", 6.0).forGetter(Lift::deflate),
                Codec.doubleRange(0, 16).optionalFieldOf("cable", 0.0).forGetter(Lift::cable)
        ).apply(i, Lift::new));

        /** Middle of the roots, and of the bunch. */
        public Vec3 middle() {
            return roots.stream().reduce(Vec3.ZERO, Vec3::add).scale(1.0 / roots.size());
        }
    }

    /**
     * The blades of the right flank; those of the left one are their mirror image.
     *
     * @param axis   middle of the ship, along x, in the structure
     * @param length of a blade, and its greatest width, in blocks
     * @param vane   block whose texture the blade has, and the one of its leading edge
     */
    public record Wings(double axis, double length, double chord, Block vane, Block spar, List<Blade> blades) {
        static final Codec<Wings> CODEC = RecordCodecBuilder.create(i -> i.group(
                Codec.DOUBLE.fieldOf("axis").forGetter(Wings::axis),
                Codec.doubleRange(2, 48).fieldOf("length").forGetter(Wings::length),
                Codec.doubleRange(0.2, 6).optionalFieldOf("chord", 1.3).forGetter(Wings::chord),
                BuiltInRegistries.BLOCK.byNameCodec().fieldOf("vane").forGetter(Wings::vane),
                BuiltInRegistries.BLOCK.byNameCodec().fieldOf("spar").forGetter(Wings::spar),
                Blade.CODEC.listOf(1, 8).fieldOf("blades").forGetter(Wings::blades)
        ).apply(i, Wings::new));
    }

    /** Its root in the structure, and its three positions: degrees swept to the back from straight out, degrees up. */
    public record Blade(Vec3 at, Angles spread, Angles folded, Angles dive) {
        static final Codec<Blade> CODEC = RecordCodecBuilder.create(i -> i.group(
                Vec3.CODEC.fieldOf("at").forGetter(Blade::at),
                Angles.CODEC.fieldOf("spread").forGetter(Blade::spread),
                Angles.CODEC.fieldOf("folded").forGetter(Blade::folded),
                Angles.CODEC.fieldOf("dive").forGetter(Blade::dive)
        ).apply(i, Blade::new));
    }

    public record Angles(double sweep, double lift) {
        static final Codec<Angles> CODEC = Codec.DOUBLE.listOf(2, 2).xmap(
                l -> new Angles(l.get(0), l.get(1)), a -> List.of(a.sweep, a.lift));
    }

    public static final ResourceKey<Registry<ShipDefinition>> REGISTRY =
            ResourceKey.createRegistryKey(DuneShips.id("ship"));

    public static final Codec<ShipDefinition> CODEC = RecordCodecBuilder.create(i -> i.group(
            ResourceLocation.CODEC.fieldOf("structure").forGetter(ShipDefinition::structure),
            BlockPos.CODEC.fieldOf("helm").forGetter(ShipDefinition::helm),
            BlockPos.CODEC.fieldOf("pilot_seat").forGetter(ShipDefinition::pilotSeat),
            Mode.CODEC.optionalFieldOf("mode", Mode.FLY).forGetter(ShipDefinition::mode),
            Codec.doubleRange(1, 25).optionalFieldOf("speed", 10.0).forGetter(ShipDefinition::speed),
            Codec.doubleRange(0.5, 10).optionalFieldOf("acceleration", 3.0).forGetter(ShipDefinition::acceleration),
            Codec.doubleRange(1, 10).optionalFieldOf("climb", 4.0).forGetter(ShipDefinition::climb),
            Codec.doubleRange(1, 10).optionalFieldOf("descend", 4.0).forGetter(ShipDefinition::descend),
            Codec.doubleRange(5, 90).optionalFieldOf("turn", 30.0).forGetter(ShipDefinition::turn),
            Codec.doubleRange(0.5, 8).optionalFieldOf("hover_height", 1.5).forGetter(ShipDefinition::hoverHeight),
            Codec.intRange(1, 1_000_000).optionalFieldOf("tank", 48000).forGetter(ShipDefinition::tank),
            Codec.doubleRange(0, 100).optionalFieldOf("burn", 1.0).forGetter(ShipDefinition::burn),
            Codec.STRING.optionalFieldOf("fuel", "ship").forGetter(ShipDefinition::fuel),
            Codec.STRING.optionalFieldOf("house").forGetter(ShipDefinition::house),
            Codec.BOOL.optionalFieldOf("hook", false).forGetter(ShipDefinition::hook),
            Parts.CODEC.forGetter(ShipDefinition::parts)
    ).apply(i, ShipDefinition::new));

    public List<Design> previous() {
        return parts.previous;
    }

    public Optional<Wings> wings() {
        return parts.wings;
    }

    public Optional<Lift> balloons() {
        return parts.balloons;
    }

    /** Translated name: {@code ship.<namespace>.<name>}. */
    public static MutableComponent name(ResourceLocation id) {
        return Component.translatable(Util.makeDescriptionId("ship", id));
    }

    /** Names of the Houses, from the resources of the pack. */
    public static MutableComponent houseName(String house) {
        return Component.translatable("dune.house." + house);
    }

    public enum Mode implements StringRepresentable {
        FLY("fly"),
        HOVER("hover");

        static final Codec<Mode> CODEC = StringRepresentable.fromEnum(Mode::values);
        private final String id;

        Mode(String id) {
            this.id = id;
        }

        @Override
        public String getSerializedName() {
            return id;
        }
    }
}
