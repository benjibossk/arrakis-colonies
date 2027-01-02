package fr.dune.vehicles.client;

import fr.dune.vehicles.DuneVehicles;
import fr.dune.vehicles.VehicleEntity;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.network.chat.Component;
import net.minecraft.world.entity.Entity;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.neoforge.client.event.CalculateDetachedCameraDistanceEvent;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.event.entity.EntityJoinLevelEvent;

@EventBusSubscriber(modid = DuneVehicles.MODID, value = Dist.CLIENT)
final class ClientEvents {
    private static Entity lastVehicle;
    private static int flightHelpDelay;

    private ClientEvents() {
    }

    /** Shown a moment after mounting, so it replaces the vanilla dismount hint instead of being hidden by it. */
    private static void flightHelp(Minecraft minecraft, LocalPlayer player) {
        Entity vehicle = player.getVehicle();
        if (vehicle != lastVehicle) {
            lastVehicle = vehicle;
            flightHelpDelay = vehicle instanceof VehicleEntity v && v.kind().flies() ? 40 : 0;
        }
        if (flightHelpDelay > 0 && --flightHelpDelay == 0) {
            minecraft.gui.setOverlayMessage(Component.translatable("hud.dune_vehicles.flight_help",
                    minecraft.options.keyJump.getTranslatedKeyMessage(),
                    minecraft.options.keySprint.getTranslatedKeyMessage()), false);
        }
    }

    @SubscribeEvent
    static void input(ClientTickEvent.Pre event) {
        Minecraft minecraft = Minecraft.getInstance();
        LocalPlayer player = minecraft.player;
        if (player == null) {
            lastVehicle = null;
            return;
        }
        flightHelp(minecraft, player);
        if (player.getVehicle() instanceof VehicleEntity vehicle
                && vehicle.getControllingPassenger() == player) {
            vehicle.setInput(player.input.up, player.input.down, player.input.left, player.input.right,
                    player.input.jumping, minecraft.options.keySprint.isDown());
        }
    }

    /** From outside, the camera of the game stands 4 blocks back: inside the hull of the long ones. */
    @SubscribeEvent
    static void camera(CalculateDetachedCameraDistanceEvent event) {
        if (event.getCamera().getEntity().getVehicle() instanceof VehicleEntity vehicle) {
            float far = switch (vehicle.kind()) {
                case SUSPENSOR_SHUTTLE -> 13F;
                case GROUNDCAR -> 8F;
                case SUSPENSOR_SPOTTER -> 6F;
                default -> 0F;
            };
            event.setDistance(Math.max(event.getDistance(), far));
        }
    }

    @SubscribeEvent
    static void join(EntityJoinLevelEvent event) {
        if (event.getLevel().isClientSide() && event.getEntity() instanceof VehicleEntity vehicle
                && !vehicle.kind().story()) {
            Minecraft.getInstance().getSoundManager().queueTickingSound(new VehicleSound(vehicle));
        }
    }
}
