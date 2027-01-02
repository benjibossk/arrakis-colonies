package fr.dune.pillards.silo;

import com.minecolonies.api.colony.buildings.modules.AbstractBuildingModule;
import com.minecolonies.api.colony.buildings.modules.IBuildingEventsModule;
import com.minecolonies.api.colony.buildings.modules.IPersistentModule;
import net.minecraft.core.BlockPos;
import net.minecraft.core.HolderLookup;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;

/**
 * The spice of one silo, saved with the colony. Everything happens on the server thread, one request after the other:
 * the spice is taken out of one side first, and only what was really taken is added to the other.
 */
public class SiloModule extends AbstractBuildingModule implements IPersistentModule, IBuildingEventsModule {
    private static final String TAG = "spice";
    private static final ResourceLocation SPICE = ResourceLocation.fromNamespaceAndPath("dunemm", "spice");
    private static final ResourceLocation SPICE_BLOCK = ResourceLocation.fromNamespaceAndPath("dunemm", "spice_block");

    private int stock;

    static Item spice() {
        return BuiltInRegistries.ITEM.get(SPICE);
    }

    static Item spiceBlock() {
        return BuiltInRegistries.ITEM.get(SPICE_BLOCK);
    }

    public int stock() {
        return stock;
    }

    /** A silo that is not built, or taken down, holds nothing new. */
    public int capacity() {
        return building == null || building.isDeconstructed() ? 0 : SiloRules.capacity(building.getBuildingLevel());
    }

    /** For the other systems: adds (or takes, below zero) and returns what was really applied. */
    public int change(int asked) {
        int done = SiloRules.change(asked, stock, capacity());
        if (done != 0) {
            stock += done;
            markDirty();
        }
        return done;
    }

    // ---------------------------------------------------------------- players
    /** Plain spice only: a stack somebody renamed or marked stays with its owner. */
    private static boolean plain(ItemStack stack, Item item) {
        return item != Items.AIR && stack.is(item) && stack.isComponentsPatchEmpty();
    }

    static int carried(Inventory inventory, Item item) {
        int n = 0;
        for (ItemStack stack : inventory.items) if (plain(stack, item)) n += stack.getCount();
        return n;
    }

    /** What the 36 slots can still take. The game's own way is not used: in creative it swallows what does not fit. */
    static int pockets(Inventory inventory, Item item) {
        int n = 0, max = item.getDefaultMaxStackSize();
        for (ItemStack stack : inventory.items) n += stack.isEmpty() ? max : plain(stack, item) ? Math.max(0, max - stack.getCount()) : 0;
        return item == Items.AIR ? 0 : n;
    }

    private static int take(Inventory inventory, Item item, int n) {
        int taken = 0;
        for (ItemStack stack : inventory.items) {
            if (taken >= n) break;
            if (!plain(stack, item)) continue;
            int part = Math.min(n - taken, stack.getCount());
            stack.shrink(part);
            taken += part;
        }
        return taken;
    }

    private static int put(Inventory inventory, Item item, int n) {
        int left = n, max = item.getDefaultMaxStackSize();
        for (ItemStack stack : inventory.items) {
            if (left <= 0 || !plain(stack, item)) continue;
            int part = Math.min(left, Math.max(0, max - stack.getCount()));
            stack.grow(part);
            left -= part;
        }
        for (int slot = 0; slot < inventory.items.size() && left > 0; slot++) {
            if (!inventory.items.get(slot).isEmpty()) continue;
            int part = Math.min(left, max);
            inventory.items.set(slot, new ItemStack(item, part));
            left -= part;
        }
        return n - left;
    }

    private void moved(ServerPlayer player) {
        player.getInventory().setChanged();
        player.containerMenu.broadcastChanges();
        markDirty();
    }

    /** From the pockets to the silo: the loose spice first, then whole blocks. Returns the spice that went in. */
    public int deposit(ServerPlayer player, int asked) {
        Inventory bag = player.getInventory();
        int in = take(bag, spice(), SiloRules.depositLoose(asked, carried(bag, spice()), SiloRules.room(stock, capacity())));
        stock += in;
        int blocks = take(bag, spiceBlock(), SiloRules.depositBlocks(asked - in, carried(bag, spiceBlock()), SiloRules.room(stock, capacity())));
        stock += blocks * SiloRules.BLOCK;
        in += blocks * SiloRules.BLOCK;
        if (in > 0) moved(player);
        return in;
    }

    /** From the silo to the pockets. Returns the spice that came out. */
    public int withdraw(ServerPlayer player, int asked) {
        Inventory bag = player.getInventory();
        int out = put(bag, spice(), SiloRules.withdraw(asked, stock, pockets(bag, spice())));
        stock -= out;
        if (out > 0) moved(player);
        return out;
    }

    // ---------------------------------------------------------------- the building
    /** The hut is broken, picked up, or the colony is gone: the spice lies where the hut stood, and does not fade. */
    @Override
    public void onDestroyed() {
        int left = stock;
        stock = 0;
        markDirty();
        Level level = building.getColony().getWorld();
        Item item = spice();
        if (left <= 0 || level == null || level.isClientSide || item == Items.AIR) return;
        BlockPos pos = building.getPosition();
        level.getChunkAt(pos);
        while (left > 0) {
            int part = Math.min(left, item.getDefaultMaxStackSize());
            ItemEntity drop = new ItemEntity(level, pos.getX() + 0.5, pos.getY() + 0.5, pos.getZ() + 0.5, new ItemStack(item, part));
            drop.setDefaultPickUpDelay();
            drop.setUnlimitedLifetime();
            drop.setInvulnerable(true);
            level.addFreshEntity(drop);
            left -= part;
        }
    }

    @Override
    public void serializeNBT(HolderLookup.Provider provider, CompoundTag tag) {
        tag.putInt(TAG, stock);
    }

    @Override
    public void deserializeNBT(HolderLookup.Provider provider, CompoundTag tag) {
        stock = Math.max(0, tag.getInt(TAG));
    }

    @Override
    public void serializeToView(RegistryFriendlyByteBuf buf) {
        buf.writeVarInt(stock);
        buf.writeVarInt(capacity());
        buf.writeBoolean(SiloBook.isOpen());
    }
}
