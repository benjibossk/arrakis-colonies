package fr.dune.defenses;

import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.WeakHashMap;
import net.minecraft.core.registries.Registries;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.tags.TagKey;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.OwnableEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import net.neoforged.neoforge.event.entity.EntityJoinLevelEvent;
import net.neoforged.neoforge.event.entity.EntityLeaveLevelEvent;

/**
 * The flying enemies of each world. Kept up to date as entities come and go, so that no turret ever searches the world.
 * A script makes a target with the scoreboard tag dune_air_foe, set before the entity joins, or with mark().
 */
public final class AirFoes {
    public static final String MARK = "dune_air_foe";
    public static final TagKey<EntityType<?>> TYPES = TagKey.create(Registries.ENTITY_TYPE, DuneDefenses.id("air_foes"));

    private static final Map<ServerLevel, AirFoes> WORLDS = new WeakHashMap<>();

    private final Set<Entity> foes = new HashSet<>();
    private final Map<UUID, Integer> missiles = new HashMap<>();

    private AirFoes() {
    }

    static AirFoes of(ServerLevel level) {
        return WORLDS.computeIfAbsent(level, key -> new AirFoes());
    }

    static void join(EntityJoinLevelEvent event) {
        if (event.getLevel() instanceof ServerLevel level && isFoe(event.getEntity())) {
            of(level).foes.add(event.getEntity());
        }
    }

    static void leave(EntityLeaveLevelEvent event) {
        if (event.getLevel() instanceof ServerLevel level) {
            AirFoes world = WORLDS.get(level);
            if (world != null) {
                world.foes.remove(event.getEntity());
            }
        }
    }

    /** Makes a target of an entity already in the world. */
    public static void mark(Entity entity) {
        entity.addTag(MARK);
        if (entity.level() instanceof ServerLevel level && isFoe(entity)) {
            of(level).foes.add(entity);
        }
    }

    /** Asked again before each shot: an entity may have been tamed or boarded since it came. */
    public static boolean isFoe(Entity entity) {
        boolean carriesPlayer = false;
        for (Entity rider : entity.getIndirectPassengers()) {
            carriesPlayer |= rider instanceof Player;
        }
        boolean owned = entity instanceof OwnableEntity pet && pet.getOwnerUUID() != null;
        return TurretRules.isFoe(entity instanceof Player, carriesPlayer, owned,
                entity.getType().is(TYPES), entity.getTags().contains(MARK));
    }

    Collection<Entity> foes() {
        return foes.isEmpty() ? List.of() : foes;
    }

    static double health(Entity entity) {
        return entity instanceof LivingEntity living ? living.getHealth() : 1;
    }

    int inFlight(UUID target) {
        return missiles.getOrDefault(target, 0);
    }

    void launched(UUID target) {
        missiles.merge(target, 1, Integer::sum);
    }

    void landed(UUID target) {
        missiles.computeIfPresent(target, (key, count) -> count > 1 ? count - 1 : null);
    }

    static Vec3 centre(Entity entity) {
        AABB box = entity.getBoundingBox();
        return box.getCenter();
    }
}
