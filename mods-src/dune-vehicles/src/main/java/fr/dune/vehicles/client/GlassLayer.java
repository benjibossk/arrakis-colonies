package fr.dune.vehicles.client;

import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.VertexFormat;
import java.util.function.Function;
import net.minecraft.Util;
import net.minecraft.client.renderer.RenderStateShard;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.resources.ResourceLocation;

/**
 * RenderType.entityTranslucent without the depth write. A vehicle is often drawn before its passengers:
 * a pane that writes its depth would hide them.
 */
final class GlassLayer extends RenderStateShard {
    private static final Function<ResourceLocation, RenderType> LAYERS = Util.memoize(texture -> RenderType.create(
            "dune_vehicles_glass", DefaultVertexFormat.NEW_ENTITY, VertexFormat.Mode.QUADS, 1536, true, true,
            RenderType.CompositeState.builder()
                    .setShaderState(RENDERTYPE_ENTITY_TRANSLUCENT_SHADER)
                    .setTextureState(new TextureStateShard(texture, false, false))
                    .setTransparencyState(TRANSLUCENT_TRANSPARENCY)
                    .setCullState(NO_CULL)
                    .setLightmapState(LIGHTMAP)
                    .setOverlayState(OVERLAY)
                    .setWriteMaskState(COLOR_WRITE)
                    .createCompositeState(true)));

    private GlassLayer() {
        super("dune_vehicles_glass", () -> { }, () -> { });
    }

    static RenderType of(ResourceLocation texture) {
        return LAYERS.apply(texture);
    }
}
