package fr.dune.vehicles.client;

import fr.dune.vehicles.VehicleEntity;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.network.chat.Component;

/** Fuel, speed and hull of the ridden vehicle, top left. */
final class VehicleHud {
    private VehicleHud() {
    }

    static void render(GuiGraphics graphics, DeltaTracker delta) {
        Minecraft minecraft = Minecraft.getInstance();
        if (minecraft.options.hideGui || minecraft.player == null
                || !(minecraft.player.getVehicle() instanceof VehicleEntity vehicle)) {
            return;
        }
        int fuel = (int) Math.ceil(vehicle.fuel() * 100.0 / vehicle.maxFuel());
        int hull = (int) Math.ceil(vehicle.health() * 100.0 / vehicle.maxHealth());
        graphics.fill(4, 4, 112, 48, 0x80000000);
        graphics.drawString(minecraft.font, Component.translatable("hud.dune_vehicles.fuel", fuel),
                8, 8, fuel > 15 ? 0xFFE8C070 : 0xFFFF5555);
        graphics.drawString(minecraft.font,
                Component.translatable("hud.dune_vehicles.speed", Math.round(vehicle.kmh())), 8, 19, 0xFFFFFFFF);
        graphics.drawString(minecraft.font, Component.translatable("hud.dune_vehicles.hull", hull),
                8, 30, hull > 30 ? 0xFFB0D0B0 : 0xFFFF5555);
        graphics.fill(8, 42, 108, 44, 0xFF404040);
        graphics.fill(8, 42, 8 + fuel, 44, 0xFFE8A030);
    }
}
