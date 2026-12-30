package fr.dune.vehicles.client;

import fr.dune.vehicles.VehicleEntity;
import fr.dune.vehicles.VehicleKind;
import net.minecraft.client.resources.sounds.AbstractTickableSoundInstance;
import net.minecraft.client.resources.sounds.SoundInstance;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;

/** Looping engine sound, silent while the vehicle has no driver. */
final class VehicleSound extends AbstractTickableSoundInstance {
    private final VehicleEntity vehicle;

    VehicleSound(VehicleEntity vehicle) {
        super(event(vehicle.kind()), SoundSource.NEUTRAL, SoundInstance.createUnseededRandom());
        this.vehicle = vehicle;
        this.looping = true;
        this.delay = 0;
        this.volume = 0.0F;
        this.x = vehicle.getX();
        this.y = vehicle.getY();
        this.z = vehicle.getZ();
    }

    private static SoundEvent event(VehicleKind kind) {
        return switch (kind) {
            case SANDBIKE -> SoundEvents.BEE_LOOP_AGGRESSIVE;
            case BUGGY -> SoundEvents.MINECART_RIDING;
            case ORNITHOPTER -> SoundEvents.BEE_LOOP;
            case GROUNDCAR -> SoundEvents.MINECART_RIDING;
            case ROYAL_CART -> SoundEvents.BEACON_AMBIENT;
            case SUSPENSOR_SLED -> SoundEvents.BEACON_AMBIENT;
            case SUSPENSOR_SCARAB -> SoundEvents.BEACON_AMBIENT;
        };
    }

    @Override
    public boolean canStartSilent() {
        return true;
    }

    @Override
    public void tick() {
        if (vehicle.isRemoved()) {
            stop();
            return;
        }
        x = vehicle.getX();
        y = vehicle.getY();
        z = vehicle.getZ();
        boolean running = vehicle.getControllingPassenger() != null && vehicle.fuel() > 0;
        VehicleKind kind = vehicle.kind();
        // Top speed over both grounds: the groundcar is faster off the sand than on it.
        float top = kind.flies() ? kind.speed : Math.max(kind.speed, kind.slowSpeed);
        float load = Math.min(1.0F, vehicle.kmh() / (top * 72.0F));
        volume = running ? 0.25F + 0.55F * load : 0.0F;
        pitch = (vehicle.kind().flies() ? 0.5F : 0.6F) + 0.5F * load;
    }
}
