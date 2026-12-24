package fr.dune.worms.block.thumper;

import fr.dune.worms.DuneWorms;
import fr.dune.worms.block.ThumperBlockEntity;
import net.minecraft.resources.ResourceLocation;
import software.bernie.geckolib.animatable.GeoAnimatable;
import software.bernie.geckolib.model.GeoModel;

public class ThumperModel extends GeoModel<ThumperBlockEntity> {

    @Override
    public ResourceLocation getModelResource(ThumperBlockEntity thumperBlockEntity) {
        return ResourceLocation.fromNamespaceAndPath(DuneWorms.MODID, "geo/thumper.geo.json");
    }

    @Override
    public ResourceLocation getTextureResource(ThumperBlockEntity thumperBlockEntity) {
        return ResourceLocation.fromNamespaceAndPath("minecraft", "textures/block/piston_side.png");
    }

    @Override
    public ResourceLocation getAnimationResource(ThumperBlockEntity thumperBlockEntity) {
        return ResourceLocation.fromNamespaceAndPath(DuneWorms.MODID, "animations/thumper.animation.json");
    }
}
