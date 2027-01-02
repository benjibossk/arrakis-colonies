package fr.dune.defenses;

import dev.ryanhcode.sable.api.sublevel.SubLevelContainer;
import dev.ryanhcode.sable.companion.math.BoundingBox3dc;
import dev.ryanhcode.sable.sublevel.SubLevel;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import net.minecraft.core.HolderLookup;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.saveddata.SavedData;
import net.minecraft.world.phys.AABB;

/**
 * Ships a script has declared hostile, with the missiles each can still take. A ship nobody declared is never a target,
 * nor one with a player aboard. A missile breaks no block: at zero the ship is "downed" and the script decides the rest.
 */
public final class EnemyShips extends SavedData {
    private static final String NAME = "dune_enemy_ships";
    private static final Factory<EnemyShips> FACTORY = new Factory<>(EnemyShips::new, EnemyShips::load);

    private final Map<UUID, Integer> hulls = new HashMap<>();

    private EnemyShips() {
    }

    private static EnemyShips load(CompoundTag tag, HolderLookup.Provider registries) {
        EnemyShips ships = new EnemyShips();
        CompoundTag hulls = tag.getCompound("hulls");
        for (String id : hulls.getAllKeys()) {
            ships.hulls.put(UUID.fromString(id), hulls.getInt(id));
        }
        return ships;
    }

    @Override
    public CompoundTag save(CompoundTag tag, HolderLookup.Provider registries) {
        CompoundTag out = new CompoundTag();
        hulls.forEach((id, left) -> out.putInt(id.toString(), left));
        tag.put("hulls", out);
        return tag;
    }

    public static EnemyShips of(ServerLevel level) {
        return level.getDataStorage().computeIfAbsent(FACTORY, NAME);
    }

    public void declare(UUID ship, int missiles) {
        hulls.put(ship, Math.max(1, missiles));
        setDirty();
    }

    public void forget(UUID ship) {
        if (hulls.remove(ship) != null) {
            setDirty();
        }
    }

    /** Missiles the ship can still take; 0 once downed, -1 for a ship that is no enemy. */
    public int left(UUID ship) {
        return hulls.getOrDefault(ship, -1);
    }

    void hit(UUID ship) {
        if (hulls.computeIfPresent(ship, (id, left) -> Math.max(0, left - 1)) != null) {
            setDirty();
        }
    }

    Set<UUID> ships() {
        return hulls.keySet();
    }

    /** Where the ship is now; null if it is gone, down, or has a player aboard. */
    AABB target(ServerLevel level, UUID ship) {
        SubLevelContainer container = left(ship) > 0 ? SubLevelContainer.getContainer(level) : null;
        SubLevel body = container == null ? null : container.getSubLevel(ship);
        if (body == null || body.isRemoved()) {
            return null;
        }
        BoundingBox3dc b = body.boundingBox();
        AABB box = new AABB(b.minX(), b.minY(), b.minZ(), b.maxX(), b.maxY(), b.maxZ());
        return level.players().stream().anyMatch(player -> box.inflate(1).intersects(player.getBoundingBox())) ? null : box;
    }
}
