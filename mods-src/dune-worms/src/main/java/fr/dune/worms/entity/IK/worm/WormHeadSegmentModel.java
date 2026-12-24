package fr.dune.worms.entity.IK.worm;// Made with Blockbench 4.9.4
// Exported for Minecraft version 1.17 or later with Mojang mappings
// Paste this class into your mod and generate all required imports


import fr.dune.worms.DuneWorms;
import net.minecraft.resources.ResourceLocation;
import software.bernie.geckolib.model.GeoModel;

public class WormHeadSegmentModel extends GeoModel<WormHeadSegment> {
	@Override
	public ResourceLocation getModelResource(WormHeadSegment wormHeadSegment) {
		return ResourceLocation.fromNamespaceAndPath(DuneWorms.MODID, "geo/worm_head_" + WormSegmentModel.family(wormHeadSegment) + ".geo.json");
	}

	@Override
	public ResourceLocation getTextureResource(WormHeadSegment wormHeadSegment) {
		return ResourceLocation.fromNamespaceAndPath(DuneWorms.MODID, "textures/entity/sandworm.png");
	}

	@Override
	public ResourceLocation getAnimationResource(WormHeadSegment wormHeadSegment) {
		return ResourceLocation.fromNamespaceAndPath(DuneWorms.MODID, "animations/no_animation.json");
	}
}
