package fr.dune.worms.client.ride;

import com.mojang.blaze3d.vertex.PoseStack;
import fr.dune.worms.DuneWorms;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.Sheets;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.client.resources.model.ModelResourceLocation;
import net.minecraft.resources.ResourceLocation;

/** The two models drawn by the ride entities, baked from plain item models. */
public final class RideModels {
    public static final ModelResourceLocation HOOK = model("hook_head"), SAIL = model("ride_sail");

    private RideModels() {
    }

    private static ModelResourceLocation model(String name) {
        return ModelResourceLocation.standalone(ResourceLocation.fromNamespaceAndPath(DuneWorms.MODID, "item/" + name));
    }

    static void draw(ModelResourceLocation id, PoseStack pose, MultiBufferSource buffers, int light) {
        Minecraft minecraft = Minecraft.getInstance();
        minecraft.getBlockRenderer().getModelRenderer().renderModel(pose.last(), buffers.getBuffer(Sheets.cutoutBlockSheet()),
                null, minecraft.getModelManager().getModel(id), 1, 1, 1, light, OverlayTexture.NO_OVERLAY);
    }
}
