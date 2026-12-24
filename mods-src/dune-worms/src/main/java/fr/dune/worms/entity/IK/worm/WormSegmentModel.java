package fr.dune.worms.entity.IK.worm;// Made with Blockbench 4.9.4
// Exported for Minecraft version 1.17 or later with Mojang mappings
// Paste this class into your mod and generate all required imports


import fr.dune.worms.DuneWorms;
import net.minecraft.resources.ResourceLocation;
import software.bernie.geckolib.model.GeoModel;

public class WormSegmentModel extends GeoModel<WormSegment> {
	@Override
	public ResourceLocation getModelResource(WormSegment wormSegment) {
		return ResourceLocation.fromNamespaceAndPath(DuneWorms.MODID, "geo/worm_segment_" + family(wormSegment) + "_" + Math.floorMod(wormSegment.getId(), "smooth".equals(family(wormSegment)) ? 2 : 4) + ".geo.json");
	}

	@Override
	public ResourceLocation getTextureResource(WormSegment wormSegment) {
		return ResourceLocation.fromNamespaceAndPath(DuneWorms.MODID, "textures/entity/sandworm.png");
	}

	@Override
	public ResourceLocation getAnimationResource(WormSegment wormSegment) {
		return ResourceLocation.fromNamespaceAndPath(DuneWorms.MODID, "animations/no_animation.json");
	}

	/** Relief of the skin, by size: a small worm is smooth, a giant one is rocky. Files made by tools/sandworm_model.py. */
	static String family(WormSegment segment) {
		double scale = segment.getVisualScale().z / 5; // the depth is not tapered toward the tail
		return scale < 0.75 ? "smooth" : scale < 1.8 ? "ringed" : "rocky";
	}
}
