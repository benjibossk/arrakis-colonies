package fr.dune.worms.kit;

import net.minecraft.core.NonNullList;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.tags.TagKey;
import net.minecraft.world.SimpleContainer;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.component.CustomData;
import net.minecraft.world.item.component.ItemContainerContents;

/**
 * What a dune:fremkit carries. The load is the vanilla container component, so it follows the item
 * everywhere; dune_holds repeats it as "id=count,..." for the KubeJS scripts (dune_crossing.js).
 * A kit never opened (bought, crafted) is sealed: the standard set appears at the first opening.
 */
public final class Fremkit {
    public static final ResourceLocation ID = ResourceLocation.fromNamespaceAndPath("dune", "fremkit");
    public static final TagKey<Item> TOOLS = TagKey.create(Registries.ITEM,
            ResourceLocation.fromNamespaceAndPath("dune", "fremkit_tools"));
    private static final String PACKED = "dune_packed";
    private static final String HOLDS = "dune_holds";

    private Fremkit() {
    }

    public static boolean is(ItemStack stack) {
        return !stack.isEmpty() && ID.equals(BuiltInRegistries.ITEM.getKey(stack.getItem()));
    }

    static boolean fits(ItemStack stack) {
        return stack.is(TOOLS) && !is(stack);
    }

    static boolean sealed(ItemStack kit) {
        return !kit.getOrDefault(DataComponents.CUSTOM_DATA, CustomData.EMPTY).copyTag().getBoolean(PACKED);
    }

    static NonNullList<ItemStack> load(ItemStack kit) {
        NonNullList<ItemStack> items = NonNullList.withSize(KitRules.SIZE, ItemStack.EMPTY);
        kit.getOrDefault(DataComponents.CONTAINER, ItemContainerContents.EMPTY).copyInto(items);
        return items;
    }

    /** The load as a container the screen can work on; a sealed kit is filled first. */
    static SimpleContainer open(ItemStack kit) {
        SimpleContainer container = new SimpleContainer(KitRules.SIZE);
        if (sealed(kit)) {
            int slot = 0;
            slot = add(container, slot, "dune:stilltent", 1);
            slot = add(container, slot, "dune:literjon", 2);
            slot = add(container, slot, "dune_worms:thumper", 1);
            add(container, slot, "dune:wkd_paracompass", 1);
            save(kit, container);
        } else {
            NonNullList<ItemStack> items = load(kit);
            for (int i = 0; i < items.size(); i++) container.setItem(i, items.get(i));
        }
        return container;
    }

    private static int add(SimpleContainer container, int slot, String id, int count) {
        Item item = BuiltInRegistries.ITEM.get(ResourceLocation.parse(id));
        ItemStack stack = new ItemStack(item, count);
        if (stack.isEmpty()) return slot;
        container.setItem(slot, stack);
        return slot + 1;
    }

    static void save(ItemStack kit, SimpleContainer container) {
        if (kit.isEmpty()) return;
        NonNullList<ItemStack> items = NonNullList.withSize(KitRules.SIZE, ItemStack.EMPTY);
        StringBuilder holds = new StringBuilder();
        for (int i = 0; i < KitRules.SIZE; i++) {
            ItemStack stack = container.getItem(i);
            items.set(i, stack.copy());
            if (stack.isEmpty()) continue;
            if (!holds.isEmpty()) holds.append(',');
            holds.append(BuiltInRegistries.ITEM.getKey(stack.getItem())).append('=').append(stack.getCount());
        }
        kit.set(DataComponents.CONTAINER, ItemContainerContents.fromItems(items));
        CustomData.update(DataComponents.CUSTOM_DATA, kit, tag -> {
            tag.putBoolean(PACKED, true);
            tag.putString(HOLDS, holds.toString());
        });
    }
}
