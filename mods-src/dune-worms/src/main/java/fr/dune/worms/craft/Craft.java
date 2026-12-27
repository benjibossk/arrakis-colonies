package fr.dune.worms.craft;

import java.util.List;
import java.util.UUID;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;

/**
 * A craft built by players, as last looked at (once per second). Read by the scripts of the pack (dune_noise_crafts.js).
 *
 * @param x      middle of the craft, in the coordinates of the world
 * @param height blocks between the craft and the ground
 * @param sand   mostly sand under it
 * @param engine something turns aboard, or a burner is lit; only looked for close to the ground
 * @param house  a ship of the pack, already heard by dune_ships
 * @param aboard who is on it, seated players first; empty for a few seconds after the last one has left
 */
public record Craft(UUID id, ServerLevel level, double x, double y, double z, double height, boolean sand, boolean engine,
                    boolean rolling, boolean house, List<ServerPlayer> aboard) {
    public boolean flying() {
        return CraftRules.flying(height);
    }
}
