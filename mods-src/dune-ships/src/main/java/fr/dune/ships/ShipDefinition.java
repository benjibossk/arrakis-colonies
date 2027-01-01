package fr.dune.ships;

import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import java.util.List;
import java.util.Optional;
import net.minecraft.Util;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Registry;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.StringRepresentable;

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
 * @param previous     earlier hulls of this ship: one already built in a world still folds into its kit
 */
public record ShipDefinition(ResourceLocation structure, BlockPos helm, BlockPos pilotSeat, Mode mode, double speed,
                             double acceleration, double climb, double descend, double turn, double hoverHeight,
                             int tank, double burn, String fuel, Optional<String> house, boolean hook, List<Design> previous) {

    /** A hull and the place of its helm. */
    public record Design(ResourceLocation structure, BlockPos helm) {
        static final Codec<Design> CODEC = RecordCodecBuilder.create(i -> i.group(
                ResourceLocation.CODEC.fieldOf("structure").forGetter(Design::structure),
                BlockPos.CODEC.fieldOf("helm").forGetter(Design::helm)
        ).apply(i, Design::new));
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
            Design.CODEC.listOf().optionalFieldOf("previous", List.of()).forGetter(ShipDefinition::previous)
    ).apply(i, ShipDefinition::new));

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
