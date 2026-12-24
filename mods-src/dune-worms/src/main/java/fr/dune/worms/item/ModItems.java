package fr.dune.worms.item;

import fr.dune.worms.DuneWorms;
import fr.dune.worms.block.ModBlocks;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.Rarity;
import net.neoforged.neoforge.registries.DeferredItem;
import net.neoforged.neoforge.registries.DeferredRegister;

public class ModItems {
    public static final DeferredRegister.Items ITEMS = DeferredRegister.createItems(DuneWorms.MODID);

    public static final DeferredItem<Item> WORM_TOOTH = ITEMS.register("sandworm_tooth",
            () -> new Item(new Item.Properties().rarity(Rarity.UNCOMMON)));
    public static final DeferredItem<ThumperItem> THUMPER_ITEM = ITEMS.register("thumper",
            () -> new ThumperItem(ModBlocks.THUMPER.get(), new Item.Properties()));
}
