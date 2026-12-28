package fr.dune.worms.client.snork;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import fr.dune.worms.DuneWorms;
import fr.dune.worms.snork.SandsnorkEntity;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.Sheets;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.client.resources.model.ModelResourceLocation;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.inventory.InventoryMenu;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.neoforge.client.event.RenderPlayerEvent;

/** The low heap of sand over a buried player, with the tube of the sandsnork coming out of it. */
public class SandsnorkRenderer extends EntityRenderer<SandsnorkEntity> {
    public static final ModelResourceLocation MOUND = ModelResourceLocation.standalone(
            ResourceLocation.fromNamespaceAndPath(DuneWorms.MODID, "item/sand_mound"));

    public SandsnorkRenderer(EntityRendererProvider.Context context) {
        super(context);
    }

    @Override
    public void render(SandsnorkEntity snork, float yaw, float partialTick, PoseStack pose, MultiBufferSource buffers, int light) {
        pose.pushPose();
        pose.translate(0, SandsnorkEntity.DEPTH, 0);
        pose.mulPose(Axis.YP.rotationDegrees(-snork.getYRot()));
        pose.translate(-0.5, 0, -0.5);
        // the entity sits inside the sand: its own light would be black, take the one above
        int above = net.minecraft.client.renderer.LevelRenderer.getLightColor(snork.level(),
                net.minecraft.core.BlockPos.containing(snork.getX(), snork.getY() + SandsnorkEntity.DEPTH + 0.5, snork.getZ()));
        Minecraft minecraft = Minecraft.getInstance();
        minecraft.getBlockRenderer().getModelRenderer().renderModel(pose.last(), buffers.getBuffer(Sheets.cutoutBlockSheet()),
                null, minecraft.getModelManager().getModel(MOUND), 1, 1, 1, above, OverlayTexture.NO_OVERLAY);
        pose.popPose();
    }

    @Override
    public ResourceLocation getTextureLocation(SandsnorkEntity snork) {
        return InventoryMenu.BLOCK_ATLAS;
    }

    /** The buried player is not drawn, nor their name. */
    @EventBusSubscriber(modid = DuneWorms.MODID, value = Dist.CLIENT)
    public static final class Hidden {
        @SubscribeEvent
        public static void render(RenderPlayerEvent.Pre event) {
            if (SandsnorkEntity.buried(event.getEntity())) event.setCanceled(true);
        }
    }
}
