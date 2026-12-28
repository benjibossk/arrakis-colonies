package fr.dune.worms.client;

import fr.dune.worms.DuneWorms;
import fr.dune.worms.block.ModBlockEntities;
import fr.dune.worms.block.thumper.ThumperRenderer;
import fr.dune.worms.client.ride.MakerHookRenderer;
import fr.dune.worms.client.ride.RideModels;
import fr.dune.worms.client.ride.RideSailRenderer;
import fr.dune.worms.client.snork.SandsnorkRenderer;
import fr.dune.worms.entity.IK.worm.WormHeadSegmentRenderer;
import fr.dune.worms.entity.IK.worm.WormSegment;
import fr.dune.worms.entity.ride.RideSailEntity;
import fr.dune.worms.entity.IK.worm.WormSegmentRenderer;
import fr.dune.worms.entity.ModEntities;
import net.minecraft.client.CameraType;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.client.renderer.entity.NoopRenderer;
import net.minecraft.util.Mth;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.neoforge.client.event.CalculateDetachedCameraDistanceEvent;
import net.neoforged.neoforge.client.event.ClientPlayerNetworkEvent;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.client.event.EntityRenderersEvent;
import net.neoforged.neoforge.client.event.ModelEvent;
import net.neoforged.neoforge.client.event.ViewportEvent;
import net.neoforged.neoforge.event.entity.EntityMountEvent;

public final class ClientEvents {
    private ClientEvents() {
    }

    @EventBusSubscriber(modid = DuneWorms.MODID, bus = EventBusSubscriber.Bus.MOD, value = Dist.CLIENT)
    public static final class ModBus {
        @SubscribeEvent
        public static void registerRenderers(EntityRenderersEvent.RegisterRenderers event) {
            event.registerEntityRenderer(ModEntities.WORM_CHAIN.get(), NoopRenderer::new);
            event.registerEntityRenderer(ModEntities.WORM_SEGMENT.get(), WormSegmentRenderer::new);
            event.registerEntityRenderer(ModEntities.WORM_HEAD_SEGMENT.get(), WormHeadSegmentRenderer::new);
            event.registerBlockEntityRenderer(ModBlockEntities.THUMPER_ENTITY.get(), ThumperRenderer::new);
            event.registerEntityRenderer(ModEntities.MAKER_HOOK.get(), MakerHookRenderer::new);
            event.registerEntityRenderer(ModEntities.RIDE_SAIL.get(), RideSailRenderer::new);
            event.registerEntityRenderer(ModEntities.SANDSNORK.get(), SandsnorkRenderer::new);
        }

        @SubscribeEvent
        public static void registerModels(ModelEvent.RegisterAdditional event) {
            event.register(RideModels.HOOK);
            event.register(RideModels.SAIL);
            event.register(SandsnorkRenderer.MOUND);
        }
    }

    @EventBusSubscriber(modid = DuneWorms.MODID, value = Dist.CLIENT)
    public static final class GameBus {
        /** Third person view from a worm: step back far enough to see it. */
        @SubscribeEvent
        public static void cameraDistance(CalculateDetachedCameraDistanceEvent event) {
            LocalPlayer player = Minecraft.getInstance().player;
            if (player != null && player.getVehicle() instanceof WormSegment) {
                event.setDistance(event.getDistance() + 7.5f);
            }
        }

        @SubscribeEvent
        public static void shake(ViewportEvent.ComputeCameraAngles event) {
            LocalPlayer player = Minecraft.getInstance().player;
            if (player == null) return;
            float amplitude = ScreenShake.amplitude((float) event.getPartialTick());
            if (amplitude <= 0.001f) return;
            // two sine waves per axis with unrelated periods: a tremor rather than random jumps
            double time = player.tickCount + event.getPartialTick();
            event.setYaw(event.getYaw() + amplitude * wave(time, 2.1, 3.7));
            event.setPitch(event.getPitch() + amplitude * wave(time, 2.6, 3.3));
            event.setRoll(event.getRoll() + amplitude * 0.6f * wave(time, 1.9, 2.9));
        }

        private static float wave(double time, double a, double b) {
            return 0.6f * Mth.sin((float) (time * a)) + 0.4f * Mth.sin((float) (time * b));
        }

        @SubscribeEvent
        public static void tick(ClientTickEvent.Post event) {
            ScreenShake.tick();
            DistantWakes.tick();
            restoreView();
        }

        @SubscribeEvent
        public static void logout(ClientPlayerNetworkEvent.LoggingOut event) {
            ScreenShake.clear();
            DistantWakes.clear();
        }

        /** The view the player had before the ride; it comes back once the sail is folded. */
        private static CameraType viewBefore;
        private static int onFoot;

        private static void restoreView() {
            Minecraft minecraft = Minecraft.getInstance();
            LocalPlayer player = minecraft.player;
            if (viewBefore == null || player == null) return;
            boolean busy = player.getVehicle() instanceof WormSegment || !player.level().getEntitiesOfClass(RideSailEntity.class,
                    player.getBoundingBox().inflate(16), sail -> sail.owner() == player).isEmpty();
            onFoot = busy ? 0 : onFoot + 1;
            if (onFoot < 10) return;
            minecraft.options.setCameraType(viewBefore);
            viewBefore = null;
        }

        @SubscribeEvent
        public static void mount(EntityMountEvent event) {
            if (!event.getLevel().isClientSide()) return;
            Minecraft minecraft = Minecraft.getInstance();
            if (event.getEntityBeingMounted() instanceof WormSegment && event.getEntityMounting() == minecraft.player) {
                if (event.isMounting()) {
                    if (viewBefore == null) viewBefore = minecraft.options.getCameraType();
                    minecraft.options.setCameraType(CameraType.THIRD_PERSON_BACK);
                }
            }
        }
    }
}
