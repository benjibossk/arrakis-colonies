package fr.dune.ships;

import dev.ryanhcode.sable.Sable;
import dev.ryanhcode.sable.api.block.BlockEntitySubLevelActor;
import dev.ryanhcode.sable.api.sublevel.ServerSubLevelContainer;
import dev.ryanhcode.sable.api.sublevel.SubLevelContainer;
import dev.ryanhcode.sable.sublevel.ServerSubLevel;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import org.jetbrains.annotations.Nullable;

/** The flying ornithopters, for the scripts: a ship is no entity, so a player aboard has no vehicle a script can read. */
public final class Aboard {
    private Aboard() {
    }

    /** The ornithopter with moving blades this player is aboard, or null. */
    @Nullable
    public static Craft of(ServerPlayer player) {
        return Sable.HELPER.getTrackingOrVehicleSubLevel(player) instanceof ServerSubLevel craft ? read(craft) : null;
    }

    /** The same from its id, or null when it is not loaded. */
    @Nullable
    public static Craft find(ServerLevel level, String id) {
        ServerSubLevelContainer container = SubLevelContainer.getContainer(level);
        if (container != null) {
            for (ServerSubLevel craft : container.getAllSubLevels()) {
                if (!craft.isRemoved() && craft.getUniqueId().toString().equals(id)) {
                    return read(craft);
                }
            }
        }
        return null;
    }

    @Nullable
    private static Craft read(ServerSubLevel craft) {
        for (BlockEntitySubLevelActor actor : craft.getPlot().getBlockEntityActors()) {
            if (actor instanceof HelmBlockEntity helm && helm.craft() == craft && helm.blades()) {
                return new Craft(craft.getUniqueId().toString(), helm, craft);
            }
        }
        return null;
    }

    public record Craft(String id, HelmBlockEntity helm, ServerSubLevel craft) {
        public double x() {
            return craft.logicalPose().position().x();
        }

        /** The lowest point of the ship. */
        public double y() {
            return craft.boundingBox().minY();
        }

        public double z() {
            return craft.logicalPose().position().z();
        }

        public boolean piloted(ServerPlayer player) {
            return helm.pilot() == player;
        }

        public boolean gliding() {
            return helm.gliding();
        }

        public boolean landed() {
            return helm.landed();
        }

        /** In units, as the tank of the ship counts them. */
        public int fuel() {
            return helm.fuel();
        }

        public void addFuel(int units) {
            helm.addFuel(units);
        }
    }
}
