package fr.dune.creatures;

import com.mojang.serialization.Codec;
import com.mojang.serialization.MapCodec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import java.util.List;
import java.util.Optional;
import net.minecraft.core.Holder;
import net.minecraft.core.Vec3i;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.RegistryFileCodec;
import net.minecraft.world.level.chunk.ChunkGeneratorStructureState;
import net.minecraft.world.level.levelgen.DensityFunction;
import net.minecraft.world.level.levelgen.structure.StructureSet;
import net.minecraft.world.level.levelgen.structure.placement.RandomSpreadStructurePlacement;
import net.minecraft.world.level.levelgen.structure.placement.RandomSpreadType;
import net.minecraft.world.level.levelgen.structure.placement.StructurePlacementType;

/**
 * minecraft:random_spread that stays clear of several other structure sets. The vanilla exclusion zone takes only
 * one, not enough for a planet with two cities, villages and forts. Two sets must never avoid each other: endless loop.
 * With "ground", the place also has to be level and dry: the terrain is read from the density function before it exists.
 */
public final class ClearOfPlacement extends RandomSpreadStructurePlacement {
    public record Zone(Holder<StructureSet> set, int chunks) {
        static final Codec<Zone> CODEC = RecordCodecBuilder.create(i -> i.group(
                RegistryFileCodec.create(Registries.STRUCTURE_SET, StructureSet.DIRECT_CODEC, false).fieldOf("set").forGetter(Zone::set),
                Codec.intRange(1, 16).fieldOf("chunks").forGetter(Zone::chunks)).apply(i, Zone::new));
    }

    /** Ground heights at the centre, the corners and the sides of a square: none under "min_y", "max_rise" blocks apart at most. */
    public record Ground(int radius, int maxRise, int minY) {
        static final Codec<Ground> CODEC = RecordCodecBuilder.create(i -> i.group(
                Codec.intRange(1, 64).fieldOf("radius").forGetter(Ground::radius),
                Codec.intRange(0, 256).fieldOf("max_rise").forGetter(Ground::maxRise),
                Codec.INT.optionalFieldOf("min_y", -64).forGetter(Ground::minY)).apply(i, Ground::new));

        boolean suits(DensityFunction density, int x, int z) {
            int low = Integer.MAX_VALUE;
            int high = Integer.MIN_VALUE;
            for (int dx = -1; dx <= 1; dx++) {
                for (int dz = -1; dz <= 1; dz++) {
                    int y = height(density, x + dx * radius, z + dz * radius);
                    low = Math.min(low, y);
                    high = Math.max(high, y);
                    if (low < minY || high - low > maxRise) {
                        return false;
                    }
                }
            }
            return true;
        }

        private static int height(DensityFunction density, int x, int z) {
            for (int y = 256; y > -64; y -= 4) {
                if (density.compute(new DensityFunction.SinglePointContext(x, y, z)) > 0) {
                    return y;
                }
            }
            return -64;
        }
    }

    public static final MapCodec<ClearOfPlacement> CODEC = RecordCodecBuilder.mapCodec(i -> i.group(
            Codec.intRange(1, 4096).fieldOf("spacing").forGetter(ClearOfPlacement::spacing),
            Codec.intRange(0, 4095).fieldOf("separation").forGetter(ClearOfPlacement::separation),
            Codec.intRange(0, Integer.MAX_VALUE).fieldOf("salt").forGetter(p -> p.saltValue),
            Zone.CODEC.listOf().optionalFieldOf("clear_of", List.of()).forGetter(p -> p.clearOf),
            Ground.CODEC.optionalFieldOf("ground").forGetter(p -> p.ground)).apply(i, ClearOfPlacement::new));

    private final int saltValue;
    private final List<Zone> clearOf;
    private final Optional<Ground> ground;

    public ClearOfPlacement(int spacing, int separation, int salt, List<Zone> clearOf, Optional<Ground> ground) {
        super(Vec3i.ZERO, FrequencyReductionMethod.DEFAULT, 1.0F, salt, Optional.empty(), spacing, separation, RandomSpreadType.LINEAR);
        if (spacing <= separation) {
            throw new IllegalArgumentException("Spacing has to be larger than separation");
        }
        this.saltValue = salt;
        this.clearOf = clearOf;
        this.ground = ground;
    }

    @Override
    public boolean applyInteractionsWithOtherStructures(ChunkGeneratorStructureState state, int x, int z) {
        for (Zone zone : clearOf) {
            if (state.hasStructureChunkInRange(zone.set(), x, z, zone.chunks())) {
                return false;
            }
        }
        return ground.isEmpty() || ground.get().suits(state.randomState().router().finalDensity(), x * 16 + 8, z * 16 + 8);
    }

    @Override
    public StructurePlacementType<?> type() {
        return DuneCreatures.CLEAR_OF.get();
    }
}
