package fr.dune.ships;

import com.mojang.serialization.Codec;
import net.minecraft.core.component.DataComponentType;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.CreativeModeTab;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.crafting.RecipeSerializer;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.entity.BlockEntityType;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.material.MapColor;
import net.minecraft.world.level.material.PushReaction;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.event.AddReloadListenerEvent;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.RegisterCommandsEvent;
import net.neoforged.neoforge.event.server.ServerStoppedEvent;
import net.neoforged.neoforge.registries.DataPackRegistryEvent;
import net.neoforged.neoforge.registries.DeferredBlock;
import net.neoforged.neoforge.registries.DeferredHolder;
import net.neoforged.neoforge.registries.DeferredItem;
import net.neoforged.neoforge.registries.DeferredRegister;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Mod(DuneShips.MODID)
public final class DuneShips {
    public static final String MODID = "dune_ships";
    public static final Logger LOGGER = LoggerFactory.getLogger("Dune Ships");

    private static final DeferredRegister.Blocks BLOCKS = DeferredRegister.createBlocks(MODID);
    private static final DeferredRegister.Items ITEMS = DeferredRegister.createItems(MODID);
    private static final DeferredRegister<BlockEntityType<?>> BLOCK_ENTITIES =
            DeferredRegister.create(Registries.BLOCK_ENTITY_TYPE, MODID);
    private static final DeferredRegister.DataComponents COMPONENTS =
            DeferredRegister.createDataComponents(Registries.DATA_COMPONENT_TYPE, MODID);
    private static final DeferredRegister<CreativeModeTab> TABS =
            DeferredRegister.create(Registries.CREATIVE_MODE_TAB, MODID);

    private static final DeferredRegister<RecipeSerializer<?>> RECIPES =
            DeferredRegister.create(Registries.RECIPE_SERIALIZER, MODID);

    static final DeferredHolder<RecipeSerializer<?>, KitRecipe.Serializer> KIT_RECIPE =
            RECIPES.register("house_kit", KitRecipe.Serializer::new);

    /** Which ship a kit holds. */
    public static final DeferredHolder<DataComponentType<?>, DataComponentType<ResourceLocation>> SHIP =
            COMPONENTS.registerComponentType("ship", b -> b.persistent(ResourceLocation.CODEC)
                    .networkSynchronized(ResourceLocation.STREAM_CODEC));
    /** Fuel left in the tank when the ship was packed. */
    public static final DeferredHolder<DataComponentType<?>, DataComponentType<Integer>> TANK =
            COMPONENTS.registerComponentType("tank", b -> b.persistent(Codec.intRange(0, Integer.MAX_VALUE))
                    .networkSynchronized(ByteBufCodecs.VAR_INT));

    /** No item and no drop: a helm only exists in an assembled ship, and cannot be mined out of it. */
    public static final DeferredBlock<HelmBlock> HELM = BLOCKS.register("helm", () -> new HelmBlock(
            BlockBehaviour.Properties.of().mapColor(MapColor.METAL).strength(-1.0F, 3600000.0F).noLootTable()
                    .noOcclusion().sound(SoundType.METAL).pushReaction(PushReaction.BLOCK).lightLevel(s -> 5)));
    public static final DeferredHolder<BlockEntityType<?>, BlockEntityType<HelmBlockEntity>> HELM_ENTITY =
            BLOCK_ENTITIES.register("helm",
                    () -> BlockEntityType.Builder.of(HelmBlockEntity::new, HELM.get()).build(null));
    public static final DeferredItem<ShipKitItem> KIT = ITEMS.register("ship_kit",
            () -> new ShipKitItem(new Item.Properties().stacksTo(1).fireResistant()));

    static {
        TABS.register("ships", () -> CreativeModeTab.builder()
                .title(Component.translatable("itemGroup.dune_ships"))
                .icon(() -> new ItemStack(KIT.get()))
                .displayItems((params, out) -> params.holders().lookup(ShipDefinition.REGISTRY)
                        .ifPresent(ships -> ships.listElementIds().map(key -> kit(key.location(), 0))
                                .forEach(out::accept)))
                .build());
    }

    public DuneShips(IEventBus modBus) {
        RECIPES.register(modBus);
        BLOCKS.register(modBus);
        ITEMS.register(modBus);
        BLOCK_ENTITIES.register(modBus);
        COMPONENTS.register(modBus);
        TABS.register(modBus);
        modBus.addListener(ShipNetwork::register);
        NeoForge.EVENT_BUS.addListener((AddReloadListenerEvent event) -> event.addListener(new Fuels()));
        modBus.addListener((DataPackRegistryEvent.NewRegistry event) -> event.dataPackRegistry(
                ShipDefinition.REGISTRY, ShipDefinition.CODEC, ShipDefinition.CODEC));
        NeoForge.EVENT_BUS.addListener((RegisterCommandsEvent event) -> ShipCommands.register(event.getDispatcher()));
        NeoForge.EVENT_BUS.addListener(CabinShade::tick);
        NeoForge.EVENT_BUS.addListener(Lifts::tick);
        NeoForge.EVENT_BUS.addListener(Noise::drops);
        NeoForge.EVENT_BUS.addListener(CableSync::tick);
        NeoForge.EVENT_BUS.addListener(CableSync::left);
        NeoForge.EVENT_BUS.addListener(RigSync::tick);
        NeoForge.EVENT_BUS.addListener(RigSync::left);
        NeoForge.EVENT_BUS.addListener((ServerStoppedEvent event) -> {
            Lifts.clear();
            CableSync.clear();
            RigSync.clear();
            Noise.clear();
        });
    }

    public static ResourceLocation id(String path) {
        return ResourceLocation.fromNamespaceAndPath(MODID, path);
    }

    public static ItemStack kit(ResourceLocation ship, int fuel) {
        ItemStack stack = new ItemStack(KIT.get());
        stack.set(SHIP.get(), ship);
        if (fuel > 0) {
            stack.set(TANK.get(), fuel);
        }
        return stack;
    }
}
