package fr.dune.worms.event;

import fr.dune.worms.DuneWorms;
import fr.dune.worms.config.ServerConfigs;
import fr.dune.worms.item.ModItems;
import net.minecraft.world.item.CreativeModeTabs;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.fml.event.config.ModConfigEvent;
import net.neoforged.neoforge.event.BuildCreativeModeTabContentsEvent;

@EventBusSubscriber(modid = DuneWorms.MODID, bus = EventBusSubscriber.Bus.MOD)
public class ModEvents {
    @SubscribeEvent
    public static void creativeTabs(BuildCreativeModeTabContentsEvent event) {
        if (event.getTabKey() == CreativeModeTabs.INGREDIENTS) {
            event.accept(ModItems.WORM_TOOTH);
        } else if (event.getTabKey() == CreativeModeTabs.REDSTONE_BLOCKS) {
            event.accept(ModItems.THUMPER_ITEM);
        }
    }

    @SubscribeEvent
    public static void configLoaded(ModConfigEvent.Loading event) {
        reload(event);
    }

    @SubscribeEvent
    public static void configReloaded(ModConfigEvent.Reloading event) {
        reload(event);
    }

    private static void reload(ModConfigEvent event) {
        if (event.getConfig().getSpec() == ServerConfigs.SPEC) ServerConfigs.reloadVehicleConfig();
    }
}
