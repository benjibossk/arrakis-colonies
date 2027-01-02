package fr.dune.vehicles;

import java.util.EnumMap;
import java.util.Map;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.tags.TagKey;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;
import net.minecraft.world.item.CreativeModeTab;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.component.CustomModelData;
import net.minecraft.world.level.block.Block;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.AddReloadListenerEvent;
import net.neoforged.neoforge.event.entity.living.LivingFallEvent;
import net.neoforged.neoforge.event.entity.player.PlayerEvent;
import net.neoforged.neoforge.registries.DeferredHolder;
import net.neoforged.neoforge.registries.DeferredItem;
import net.neoforged.neoforge.registries.DeferredRegister;

@Mod(DuneVehicles.MODID)
public final class DuneVehicles {
    public static final String MODID = "dune_vehicles";

    /** Takes a kit off a vehicle: a sneaking right-click with it. */
    public static final TagKey<Item> KIT_TOOL = TagKey.create(Registries.ITEM, id("kit_tool"));
    public static final TagKey<Item> REPAIR = TagKey.create(Registries.ITEM, id("repair"));
    public static final TagKey<Block> SAND = TagKey.create(Registries.BLOCK, id("sand"));
    /** Sand on which the worm hears a vehicle: also the sands that do not let it reach its full speed. */
    public static final TagKey<Block> HEARD_SAND = TagKey.create(Registries.BLOCK, id("heard_sand"));

    private static final DeferredRegister.Items ITEMS = DeferredRegister.createItems(MODID);
    private static final DeferredRegister<EntityType<?>> ENTITIES =
            DeferredRegister.create(Registries.ENTITY_TYPE, MODID);
    private static final DeferredRegister<CreativeModeTab> TABS =
            DeferredRegister.create(Registries.CREATIVE_MODE_TAB, MODID);

    private static final Map<VehicleKind, DeferredHolder<EntityType<?>, EntityType<VehicleEntity>>> TYPES =
            new EnumMap<>(VehicleKind.class);
    private static final Map<VehicleKind, DeferredItem<VehicleItem>> VEHICLE_ITEMS = new EnumMap<>(VehicleKind.class);

    private static final DeferredItem<FuelCanItem> FUEL_CAN = ITEMS.register("fuel_can",
            () -> new FuelCanItem(new Item.Properties().stacksTo(16)));
    private static final DeferredItem<FuelCanItem> SEED_OIL_CAN = ITEMS.register("seed_oil_can",
            () -> new FuelCanItem(new Item.Properties().stacksTo(16).craftRemainder(FUEL_CAN.get())));

    private static final Map<Kit, DeferredItem<KitItem>> KIT_ITEMS = new EnumMap<>(Kit.class);

    static {
        for (Kit kit : Kit.values()) {
            KIT_ITEMS.put(kit, ITEMS.register("kit_" + kit.id,
                    () -> new KitItem(kit, new Item.Properties().stacksTo(16))));
        }
        for (VehicleKind kind : VehicleKind.values()) {
            TYPES.put(kind, ENTITIES.register(kind.id, () -> EntityType.Builder
                    .<VehicleEntity>of((type, level) -> new VehicleEntity(type, level, kind), MobCategory.MISC)
                    .sized(kind.width, kind.height)
                    .clientTrackingRange(10)
                    .updateInterval(1)
                    .build(kind.id)));
            if (kind.story()) {
                continue;
            }
            VEHICLE_ITEMS.put(kind, ITEMS.register(kind.id,
                    () -> new VehicleItem(kind, new Item.Properties().stacksTo(1).fireResistant())));
        }
        TABS.register("vehicles", () -> CreativeModeTab.builder()
                .title(Component.translatable("itemGroup.dune_vehicles"))
                .icon(() -> new ItemStack(item(VehicleKind.ORNITHOPTER)))
                .displayItems((params, out) -> {
                    out.accept(item(VehicleKind.SANDBIKE));
                    addLooks(out, VehicleKind.BUGGY);
                    out.accept(item(VehicleKind.GROUNDCAR));
                    out.accept(item(VehicleKind.SUSPENSOR_SLED));
                    out.accept(item(VehicleKind.SUSPENSOR_SCARAB));
                    out.accept(item(VehicleKind.SUSPENSOR_SHUTTLE));
                    out.accept(item(VehicleKind.SUSPENSOR_SPOTTER));
                    out.accept(FUEL_CAN.get());
                    out.accept(SEED_OIL_CAN.get());
                    KIT_ITEMS.values().forEach(kit -> out.accept(kit.get()));
                    addLooks(out, VehicleKind.ORNITHOPTER);
                })
                .build());
    }

    private static void addLooks(CreativeModeTab.Output out, VehicleKind kind) {
        for (int variant = 0; variant < VehicleEntity.variants(kind).length; variant++) {
            ItemStack stack = new ItemStack(item(kind));
            if (variant > 0) {
                stack.set(DataComponents.CUSTOM_MODEL_DATA, new CustomModelData(variant));
            }
            out.accept(stack);
        }
    }

    public DuneVehicles(IEventBus modBus) {
        ITEMS.register(modBus);
        ENTITIES.register(modBus);
        TABS.register(modBus);
        NeoForge.EVENT_BUS.addListener((AddReloadListenerEvent event) -> event.addListener(new Fuels()));
        // Fired before the player is saved: when the pilot leaves, the soldiers stay in the world.
        // A player who only rides along leaves the crew aboard.
        NeoForge.EVENT_BUS.addListener((PlayerEvent.PlayerLoggedOutEvent event) -> {
            if (event.getEntity().getVehicle() instanceof VehicleEntity vehicle && vehicle.kind().floats()
                    && vehicle.getFirstPassenger() == event.getEntity()) {
                vehicle.unloadCrew();
            }
        });
        NeoForge.EVENT_BUS.addListener((LivingFallEvent event) -> {
            if (event.getEntity().getVehicle() instanceof VehicleEntity) {
                event.setCanceled(true);
            }
        });
    }

    public static ResourceLocation id(String path) {
        return ResourceLocation.fromNamespaceAndPath(MODID, path);
    }

    public static EntityType<VehicleEntity> type(VehicleKind kind) {
        return TYPES.get(kind).get();
    }

    public static KitItem item(Kit kit) {
        return KIT_ITEMS.get(kit).get();
    }

    public static VehicleItem item(VehicleKind kind) {
        return VEHICLE_ITEMS.get(kind).get();
    }
}
