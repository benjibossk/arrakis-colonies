package fr.dune.creatures;

import java.util.ArrayList;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.neoforge.event.tick.EntityTickEvent;

/**
 * Kulons bought before the mod had the animal were donkeys of the game, tagged dune_wkp_kulon by the pack script.
 * The first time one ticks it becomes a kulon with everything it saved: chest, saddle, owner, name, tags, lead, UUID.
 */
@EventBusSubscriber(modid = DuneCreatures.MODID)
final class KulonSwap {
    private static final String TAG = "dune_wkp_kulon";

    private KulonSwap() {
    }

    @SubscribeEvent
    static void tick(EntityTickEvent.Post event) {
        Entity old = event.getEntity();
        if (old.getType() != EntityType.DONKEY || old.isRemoved() || !(old.level() instanceof ServerLevel level)
                || !old.getTags().contains(TAG)) {
            return;
        }
        Kulon kulon = DuneCreatures.kulon().create(level);
        if (kulon == null) {
            return;
        }
        kulon.load(old.saveWithoutId(new CompoundTag()));
        var riders = new ArrayList<>(old.getPassengers());
        old.ejectPassengers();
        // gone first: the kulon keeps its UUID
        old.discard();
        if (level.addFreshEntity(kulon)) {
            riders.forEach(rider -> rider.startRiding(kulon, true));
        }
    }
}
