package fr.dune.pillards.silo;

import com.minecolonies.api.colony.buildings.registry.BuildingEntry;
import com.minecolonies.api.items.ItemBlockHut;
import com.minecolonies.api.tileentities.MinecoloniesTileEntities;
import com.minecolonies.apiimp.CommonMinecoloniesAPIImpl;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.item.CreativeModeTab;
import net.minecraft.world.item.Item;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.neoforge.event.BlockEntityTypeAddBlocksEvent;
import net.neoforged.neoforge.event.BuildCreativeModeTabContentsEvent;
import net.neoforged.neoforge.network.event.RegisterPayloadHandlersEvent;
import net.neoforged.neoforge.registries.DeferredHolder;
import net.neoforged.neoforge.registries.DeferredRegister;

/** Registers the hut block, its item, the building and its message with MineColonies. */
final class SiloSetup {
    static final String MOD = "dune_pillards";
    static final String HUT = "blockhutspicesilo";
    static final ResourceLocation BUILDING_ID = id("spicesilo");

    private static final DeferredRegister.Blocks BLOCKS = DeferredRegister.createBlocks(MOD);
    private static final DeferredRegister.Items ITEMS = DeferredRegister.createItems(MOD);
    private static final DeferredRegister<BuildingEntry> BUILDINGS = DeferredRegister.create(CommonMinecoloniesAPIImpl.BUILDINGS, MOD);
    private static final ResourceKey<CreativeModeTab> HUTS_TAB =
        ResourceKey.create(Registries.CREATIVE_MODE_TAB, ResourceLocation.fromNamespaceAndPath("minecolonies", "mchuts"));

    /** The spice and its page; the key is also the name of its tag in the save of the colony: never change it. */
    static final BuildingEntry.ModuleProducer<SiloModule, SiloModuleView> SPICE =
        new BuildingEntry.ModuleProducer<>("dune_spice_silo", SiloModule::new, () -> SiloModuleView::new);

    static final DeferredHolder<net.minecraft.world.level.block.Block, SiloBlock> BLOCK = BLOCKS.register(HUT, SiloBlock::new);
    static final DeferredHolder<Item, ItemBlockHut> ITEM = ITEMS.register(HUT, () -> new ItemBlockHut(BLOCK.get(), new Item.Properties()));
    static final DeferredHolder<BuildingEntry, BuildingEntry> BUILDING = BUILDINGS.register("spicesilo", () -> new BuildingEntry.Builder()
        .setBuildingBlock(BLOCK.get())
        .setBuildingProducer(SiloBuilding::new)
        .setBuildingViewProducer(() -> SiloBuilding.View::new)
        .setRegistryName(BUILDING_ID)
        .addBuildingModuleProducer(SPICE)
        .createBuildingEntry());

    private SiloSetup() {}

    static ResourceLocation id(String path) {
        return ResourceLocation.fromNamespaceAndPath(MOD, path);
    }

    static void init(IEventBus bus) {
        BLOCKS.register(bus);
        ITEMS.register(bus);
        BUILDINGS.register(bus);
        bus.addListener((BlockEntityTypeAddBlocksEvent e) -> e.modify(MinecoloniesTileEntities.BUILDING.get(), BLOCK.get()));
        bus.addListener((BuildCreativeModeTabContentsEvent e) -> { if (e.getTabKey().equals(HUTS_TAB)) e.accept(ITEM.get()); });
        bus.addListener((RegisterPayloadHandlersEvent e) -> SiloMessage.TYPE.register(e.registrar("1").optional()));
    }
}
