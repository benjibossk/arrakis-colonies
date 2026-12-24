package fr.dune.worms.registry.common;

import fr.dune.worms.DuneWorms;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.tags.TagKey;
import net.minecraft.world.level.biome.Biome;

public class TagRegistry {
    public static final TagKey<Biome> SANDWORM_SPAWNABLE = TagKey.create(Registries.BIOME, ResourceLocation.fromNamespaceAndPath(DuneWorms.MODID, "can_spawn_sandworms"));
}
