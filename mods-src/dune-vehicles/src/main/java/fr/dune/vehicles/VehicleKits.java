package fr.dune.vehicles;

import java.util.List;
import net.minecraft.world.item.ItemStack;

/**
 * The only door to the kits of a vehicle, on the server: a player's click today, the mechanic's garage later (see
 * docs/VEHICLE_KITS.md). Neither method touches the inventory of anyone: the caller takes and gives the items.
 */
public final class VehicleKits {
    public enum Result { FITTED, ALREADY, NO_SLOT, LOANED }

    private VehicleKits() {
    }

    public static Result install(VehicleEntity vehicle, Kit kit) {
        if (!KitRules.fits(vehicle.kind().id, kit)) {
            return Result.NO_SLOT;
        }
        // a loaned vehicle leaves with whatever it carries
        if (vehicle.isInvulnerable()) {
            return Result.LOANED;
        }
        if (kit.in(vehicle.kitMask())) {
            return Result.ALREADY;
        }
        List<Kit> kits = vehicle.kits();
        kits.add(kit);
        vehicle.setKits(kits);
        return Result.FITTED;
    }

    /** The item of the removed kit, or an empty stack if it cannot come off. What no longer fits in the trunk is kept
     * in the room left, and the rest falls next to the vehicle. */
    public static ItemStack remove(VehicleEntity vehicle, Kit kit) {
        if (vehicle.isInvulnerable() || !KitRules.canRemove(kit, vehicle.kitMask(), vehicle.fuel())) {
            return ItemStack.EMPTY;
        }
        List<Kit> kits = vehicle.kits();
        kits.remove(kit);
        vehicle.setKits(kits);
        return new ItemStack(DuneVehicles.item(kit));
    }
}
