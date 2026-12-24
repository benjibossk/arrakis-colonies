package fr.dune.worms.item;

import software.bernie.geckolib.model.GeoModel;
import software.bernie.geckolib.renderer.GeoItemRenderer;

public class ThumperItemRenderer extends GeoItemRenderer<ThumperItem> {
    public ThumperItemRenderer() {
        super(new ThumperItemModel());
    }
}
