package fr.dune.worms.item;

import fr.dune.worms.DuneWorms;
import net.minecraft.resources.ResourceLocation;
import software.bernie.geckolib.model.GeoModel;

public class ThumperItemModel extends GeoModel<ThumperItem> {

    @Override
    public ResourceLocation getModelResource(ThumperItem thumperItem) {
        return ResourceLocation.fromNamespaceAndPath(DuneWorms.MODID, "geo/thumper.geo.json");
    }

    @Override
    public ResourceLocation getTextureResource(ThumperItem thumperItem) {
        return ResourceLocation.fromNamespaceAndPath("minecraft", "textures/block/piston_side.png");
    }

    @Override
    public ResourceLocation getAnimationResource(ThumperItem thumperItem) {
        return ResourceLocation.fromNamespaceAndPath(DuneWorms.MODID, "animations/thumper.animation.json");
    }
}
