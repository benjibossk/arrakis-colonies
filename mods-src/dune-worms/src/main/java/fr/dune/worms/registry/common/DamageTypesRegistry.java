package fr.dune.worms.registry.common;

import fr.dune.worms.DuneWorms;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.damagesource.DamageType;

public class DamageTypesRegistry {
    public static final ResourceKey<DamageType> WORM = register("worm");

    private static ResourceKey<DamageType> register(String name) {
        return ResourceKey.create(Registries.DAMAGE_TYPE, ResourceLocation.fromNamespaceAndPath(DuneWorms.MODID, name));
    }
}
