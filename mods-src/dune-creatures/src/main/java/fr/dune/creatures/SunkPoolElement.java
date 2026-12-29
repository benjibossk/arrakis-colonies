package fr.dune.creatures;

import com.mojang.datafixers.util.Either;
import com.mojang.serialization.Codec;
import com.mojang.serialization.MapCodec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import java.util.Optional;
import net.minecraft.core.Holder;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.level.levelgen.structure.pools.SinglePoolElement;
import net.minecraft.world.level.levelgen.structure.pools.StructurePoolElementType;
import net.minecraft.world.level.levelgen.structure.pools.StructureTemplatePool;
import net.minecraft.world.level.levelgen.structure.templatesystem.LiquidSettings;
import net.minecraft.world.level.levelgen.structure.templatesystem.StructureProcessorList;
import net.minecraft.world.level.levelgen.structure.templatesystem.StructureTemplate;

/**
 * A template with layers under the ground. The game takes the first layer of every template for its floor: the terrain
 * adaptation then digs the ground away all round the buried layers, and the place stands in a pit. Here the pool says
 * which layer is the first one over the ground ("ground_level_delta"): the earth is filled up to it, and only what is
 * above it is cleared. The start height of the structure is then 0.
 */
public class SunkPoolElement extends SinglePoolElement {
    public static final MapCodec<SunkPoolElement> CODEC = RecordCodecBuilder.mapCodec(i -> i.group(
            templateCodec(), processorsCodec(), projectionCodec(), overrideLiquidSettingsCodec(),
            Codec.intRange(0, 64).fieldOf("ground_level_delta").forGetter(e -> e.groundLevelDelta)
    ).apply(i, SunkPoolElement::new));

    private final int groundLevelDelta;

    protected SunkPoolElement(Either<ResourceLocation, StructureTemplate> template, Holder<StructureProcessorList> processors,
                              StructureTemplatePool.Projection projection, Optional<LiquidSettings> liquids, int groundLevelDelta) {
        super(template, processors, projection, liquids);
        this.groundLevelDelta = groundLevelDelta;
    }

    @Override
    public int getGroundLevelDelta() {
        return groundLevelDelta;
    }

    @Override
    public StructurePoolElementType<?> getType() {
        return DuneCreatures.SUNK_POOL_ELEMENT.get();
    }

    @Override
    public String toString() {
        return "Sunk[" + template + ", " + groundLevelDelta + "]";
    }
}
