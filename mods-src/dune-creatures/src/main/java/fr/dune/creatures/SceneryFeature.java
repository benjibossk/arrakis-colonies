package fr.dune.creatures;

import com.mojang.serialization.Codec;
import com.mojang.serialization.codecs.RecordCodecBuilder;
import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Vec3i;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.RandomSource;
import net.minecraft.world.level.WorldGenLevel;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Mirror;
import net.minecraft.world.level.block.Rotation;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.levelgen.feature.Feature;
import net.minecraft.world.level.levelgen.feature.FeaturePlaceContext;
import net.minecraft.world.level.levelgen.feature.configurations.FeatureConfiguration;
import net.minecraft.world.level.levelgen.structure.templatesystem.BlockIgnoreProcessor;
import net.minecraft.world.level.levelgen.structure.templatesystem.StructurePlaceSettings;
import net.minecraft.world.level.levelgen.structure.templatesystem.StructureTemplate;

/**
 * Scenery: one of several templates (rocks, arches, topiary, pylons), turned at random and set into the ground, never
 * over a structure. Drawn by tools/gen_scenery.py; a template is at most 31 blocks wide, the reach of a feature.
 */
public final class SceneryFeature extends Feature<SceneryFeature.Config> {
    /** sink: blocks under the lowest ground of the footprint; max_rise: steepest ground; depth: deepest water, 0 for dry land;
     *  open: blocks around the footprint where nothing may stand (a tree of a chunk drawn before); apart: biomes that may not begin there. */
    public record Config(List<ResourceLocation> templates, int sink, int maxRise, int depth, int open,
                         List<ResourceLocation> apart) implements FeatureConfiguration {
        static final Codec<Config> CODEC = RecordCodecBuilder.create(i -> i.group(
                ResourceLocation.CODEC.listOf(1, 64).fieldOf("templates").forGetter(Config::templates),
                Codec.intRange(0, 16).optionalFieldOf("sink", 1).forGetter(Config::sink),
                Codec.intRange(0, 64).optionalFieldOf("max_rise", 6).forGetter(Config::maxRise),
                Codec.intRange(0, 64).optionalFieldOf("depth", 0).forGetter(Config::depth),
                Codec.intRange(0, 16).optionalFieldOf("open", 0).forGetter(Config::open),
                ResourceLocation.CODEC.listOf().optionalFieldOf("apart", List.of()).forGetter(Config::apart)).apply(i, Config::new));
    }

    private static final int REACH = 31;

    public SceneryFeature() {
        super(Config.CODEC);
    }

    @Override
    public boolean place(FeaturePlaceContext<Config> context) {
        WorldGenLevel level = context.level();
        RandomSource random = context.random();
        Config config = context.config();
        ResourceLocation id = config.templates().get(random.nextInt(config.templates().size()));
        StructureTemplate template = level.getLevel().getStructureManager().get(id).orElse(null);
        if (template == null) {
            return false;
        }
        Rotation rotation = Rotation.getRandom(random);
        Vec3i size = template.getSize(rotation);
        if (size.getX() > REACH || size.getZ() > REACH) {
            return false;
        }
        BlockPos corner = context.origin().offset(-size.getX() / 2, 0, -size.getZ() / 2);
        int low = Integer.MAX_VALUE;
        int high = Integer.MIN_VALUE;
        for (int i = 0; i <= 2; i++) {
            for (int j = 0; j <= 2; j++) {
                int x = corner.getX() + (size.getX() - 1) * i / 2;
                int z = corner.getZ() + (size.getZ() - 1) * j / 2;
                if (level.getChunk(x >> 4, z >> 4).hasAnyStructureReferences()) {
                    return false;
                }
                int floor = level.getHeight(Heightmap.Types.OCEAN_FLOOR_WG, x, z);
                if (level.getHeight(Heightmap.Types.WORLD_SURFACE_WG, x, z) - floor > config.depth()) {
                    return false;
                }
                low = Math.min(low, floor);
                high = Math.max(high, floor);
            }
        }
        if (high - low > config.maxRise()) {
            return false;
        }
        if (config.open() > 0 && !isOpen(level, context.origin(), size, config)) {
            return false;
        }
        BlockPos at = template.getZeroPositionWithTransform(corner.atY(low - config.sink()), Mirror.NONE, rotation);
        StructurePlaceSettings settings = new StructurePlaceSettings().setRotation(rotation).setRandom(random)
                .addProcessor(BlockIgnoreProcessor.STRUCTURE_AND_AIR);
        return template.placeInWorld(level, at, at, settings, random, Block.UPDATE_CLIENTS);
    }

    /** Nothing taller than grass stands on the footprint nor around it. Never reads past 16 blocks: the reach of a feature. */
    private static boolean isOpen(WorldGenLevel level, BlockPos origin, Vec3i size, Config config) {
        int rx = Math.min(16, size.getX() / 2 + config.open());
        int rz = Math.min(16, size.getZ() / 2 + config.open());
        for (int dx = -rx; dx <= rx; dx += 2) {
            for (int dz = -rz; dz <= rz; dz += 2) {
                int x = origin.getX() + dx;
                int z = origin.getZ() + dz;
                int floor = level.getHeight(Heightmap.Types.WORLD_SURFACE_WG, x, z);
                if (level.getHeight(Heightmap.Types.WORLD_SURFACE, x, z) - floor > 2) {
                    return false;
                }
                // the biome of the column itself: getBiome() blurs the borders and may read a chunk out of reach
                if (!config.apart().isEmpty() && level.getNoiseBiome(x >> 2, floor >> 2, z >> 2).unwrapKey()
                        .filter(k -> config.apart().contains(k.location())).isPresent()) {
                    return false;
                }
            }
        }
        return true;
    }
}
