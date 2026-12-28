package fr.dune.worms.kit;

import net.minecraft.world.SimpleContainer;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.inventory.ChestMenu;
import net.minecraft.world.inventory.ClickType;
import net.minecraft.world.inventory.MenuType;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.ItemStack;

/** A two-row chest screen (no client code) over what the held kit carries. */
final class FremkitMenu extends ChestMenu {
    private final ItemStack kit;
    private final int kitSlot;

    FremkitMenu(int id, Inventory inventory, ItemStack kit, int kitSlot) {
        super(MenuType.GENERIC_9x2, id, inventory, Fremkit.open(kit), KitRules.ROWS);
        this.kit = kit;
        this.kitSlot = kitSlot;
        SimpleContainer load = (SimpleContainer) getContainer();
        for (int i = 0; i < KitRules.SIZE; i++) {
            Slot old = slots.get(i);
            Slot slot = new Slot(load, i, old.x, old.y) {
                @Override
                public boolean mayPlace(ItemStack stack) {
                    return Fremkit.fits(stack);
                }
            };
            slot.index = i;
            slots.set(i, slot);
        }
        load.addListener(c -> Fremkit.save(kit, load));
    }

    @Override
    public void clicked(int slot, int button, ClickType type, Player player) {
        if (KitRules.frozen(slot, type == ClickType.SWAP, button, kitSlot)) return;
        super.clicked(slot, button, type, player);
    }

    @Override
    public boolean stillValid(Player player) {
        return player.isAlive() && !kit.isEmpty() && player.getInventory().getItem(kitSlot) == kit;
    }
}
