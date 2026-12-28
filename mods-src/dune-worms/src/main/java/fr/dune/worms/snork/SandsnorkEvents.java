package fr.dune.worms.snork;

import fr.dune.worms.DuneWorms;
import net.minecraft.tags.DamageTypeTags;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.damagesource.DamageTypes;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.UseAnim;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.neoforge.event.entity.living.LivingChangeTargetEvent;
import net.neoforged.neoforge.event.entity.living.LivingDamageEvent;
import net.neoforged.neoforge.event.entity.living.LivingEvent;
import net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent;
import net.neoforged.neoforge.event.entity.player.AttackEntityEvent;
import net.neoforged.neoforge.event.entity.player.PlayerEvent;
import net.neoforged.neoforge.event.entity.player.PlayerInteractEvent;

/** What a buried player is to the others, and what brings them out. */
@EventBusSubscriber(modid = DuneWorms.MODID)
public final class SandsnorkEvents {
    private SandsnorkEvents() {
    }

    @SubscribeEvent
    public static void visibility(LivingEvent.LivingVisibilityEvent event) {
        if (SandsnorkEntity.buried(event.getEntity())) event.modifyVisibility(0);
    }

    /** For the mobs that pick their target without looking: only a step on the mound finds the man. */
    @SubscribeEvent
    public static void target(LivingChangeTargetEvent event) {
        var target = event.getNewAboutToBeSetTarget();
        if (target != null && SandsnorkEntity.buried(target) && event.getEntity().distanceToSqr(target) > 6) {
            event.setCanceled(true);
        }
    }

    /** Saved on the sand, not under it. */
    @SubscribeEvent
    public static void leave(PlayerEvent.PlayerLoggedOutEvent event) {
        if (SandsnorkEntity.buried(event.getEntity())) event.getEntity().stopRiding();
    }

    /** They breathe through the tube: the sand around them does not choke them. */
    @SubscribeEvent
    public static void choke(LivingIncomingDamageEvent event) {
        if (event.getSource().is(DamageTypes.IN_WALL) && SandsnorkEntity.buried(event.getEntity())) event.setCanceled(true);
    }

    /**
     * The worm, a blast, a blade: a blow from outside throws them out. Thirst, heat, hunger or poison hurt without
     * betraying anybody: the sand is a shelter, not a cure.
     */
    @SubscribeEvent
    public static void hurt(LivingDamageEvent.Post event) {
        if (SandsnorkEntity.buried(event.getEntity()) && blow(event.getSource())) event.getEntity().stopRiding();
    }

    private static boolean blow(DamageSource source) {
        return source.getEntity() != null || source.getDirectEntity() != null || source.getSourcePosition() != null
                || source.is(DamageTypeTags.IS_EXPLOSION)
                // the worm's own damage names no entity
                || source.typeHolder().unwrapKey().map(k -> k.location().getNamespace().equals(DuneWorms.MODID)).orElse(false);
    }

    /** The ambush: the blow is struck from outside, with its strength. */
    @SubscribeEvent
    public static void attack(AttackEntityEvent event) {
        Player player = event.getEntity();
        if (!player.level().isClientSide() && SandsnorkEntity.buried(player)) player.stopRiding();
    }

    /** No shooting from under the sand; one may still eat and drink there. */
    @SubscribeEvent
    public static void use(PlayerInteractEvent.RightClickItem event) {
        Player player = event.getEntity();
        // the very click that buried them, or the other hand's in the same moment, does not count
        if (player.getVehicle() instanceof SandsnorkEntity snork && snork.tickCount < 10) return;
        UseAnim anim = event.getItemStack().getUseAnimation();
        if (!player.level().isClientSide() && SandsnorkEntity.buried(player) && anim != UseAnim.EAT && anim != UseAnim.DRINK) {
            player.stopRiding();
        }
    }
}
