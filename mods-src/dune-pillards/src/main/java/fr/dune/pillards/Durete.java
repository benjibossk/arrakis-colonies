package fr.dune.pillards;

import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.neoforged.neoforge.common.damagesource.DamageContainer;
import net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent;

/**
 * Against Dune foes, the enchantments of the game protect only in part, so that they do not undo the difficulty. Every
 * other harm (fall, fire, monsters of the game) is left alone. The switch and the numbers come from kubejs
 * (server_scripts/dune_breakers.js); until it speaks, nothing changes.
 */
public final class Durete {
    /** A victim with this tag is being harmed by a Dune foe without an attacker (the special attacks of champions). */
    private static final String HARM = "dune_foe_harm";
    private static boolean on;
    private static float share = 1, max = 1;

    private Durete() {}

    /** Called by dune_breakers.js at the start and by /dune_breakers. */
    public static void set(boolean enabled, float part, float most) {
        on = enabled;
        share = part;
        max = most;
    }

    /** The level of an enchantment on the item in the main hand, by id. */
    public static int level(LivingEntity e, String id) {
        var key = ResourceKey.create(Registries.ENCHANTMENT, ResourceLocation.parse(id));
        return e.level().registryAccess().lookupOrThrow(Registries.ENCHANTMENT).get(key)
            .map(h -> e.getMainHandItem().getEnchantmentLevel(h)).orElse(0);
    }

    static void incoming(LivingIncomingDamageEvent ev) {
        if (!on || !(ev.getEntity() instanceof ServerPlayer p)) return;
        if (!p.getTags().contains(HARM) && !foe(ev.getSource().getEntity())) return;
        ev.addReductionModifier(DamageContainer.Reduction.ENCHANTMENTS,
            (container, reduction) -> Math.min(reduction * share, container.getNewDamage() * max));
    }

    /** Soldiers and creatures of the Dune mods, raiders of the colonies, and whoever a script marked as a foe. */
    private static boolean foe(Entity e) {
        if (!(e instanceof LivingEntity) || e instanceof ServerPlayer) return false;
        var id = BuiltInRegistries.ENTITY_TYPE.getKey(e.getType());
        if (id.getNamespace().startsWith("dune")) return true;
        for (var tag : e.getTags())
            if (tag.equals("dune_boss") || tag.equals("dune_champion") || tag.equals("dune_battle_boss")
                || tag.equals("dune_capitaine") || tag.equals("dune_camp")) return true;
        return id.getNamespace().equals("minecolonies")
            && id.getPath().matches(".*(barbarian|norsemen|shieldmaiden|pirate|mummy|pharao|amazon).*");
    }
}
