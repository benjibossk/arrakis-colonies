package fr.dune.worms.kit;

import fr.dune.worms.DuneWorms;
import net.minecraft.ChatFormatting;
import net.minecraft.core.component.DataComponents;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.chat.Component;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.TickTask;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.SimpleMenuProvider;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.component.ItemContainerContents;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.neoforge.event.entity.EntityLeaveLevelEvent;
import net.neoforged.neoforge.event.entity.player.ItemTooltipEvent;
import net.neoforged.neoforge.event.entity.player.PlayerInteractEvent;

@EventBusSubscriber(modid = DuneWorms.MODID)
public final class FremkitEvents {
    private FremkitEvents() {
    }

    @SubscribeEvent
    public static void open(PlayerInteractEvent.RightClickItem event) {
        ItemStack kit = event.getItemStack();
        if (!Fremkit.is(kit)) return;
        event.setCancellationResult(InteractionResult.sidedSuccess(event.getLevel().isClientSide()));
        event.setCanceled(true);
        if (!(event.getEntity() instanceof ServerPlayer player)) return;
        int slot = event.getHand() == InteractionHand.MAIN_HAND ? player.getInventory().selected : KitRules.OFF_HAND;
        player.openMenu(new SimpleMenuProvider((id, inventory, p) -> new FremkitMenu(id, inventory, kit, slot),
                kit.getHoverName()));
        player.level().playSound(null, player.blockPosition(), SoundEvents.BUNDLE_DROP_CONTENTS,
                SoundSource.PLAYERS, 1, 0.8F);
    }

    @SubscribeEvent
    public static void tooltip(ItemTooltipEvent event) {
        ItemStack kit = event.getItemStack();
        if (!Fremkit.is(kit)) return;
        event.getToolTip().add(Component.translatable("dune.kit.tip").withStyle(ChatFormatting.GRAY));
        if (Fremkit.sealed(kit)) {
            event.getToolTip().add(Component.translatable("dune.kit.sealed").withStyle(ChatFormatting.DARK_AQUA));
            return;
        }
        for (ItemStack stack : Fremkit.load(kit)) {
            if (stack.isEmpty()) continue;
            event.getToolTip().add(Component.literal(stack.getCount() + " x ").append(stack.getHoverName())
                    .withStyle(ChatFormatting.DARK_AQUA));
        }
    }

    /** A kit burnt or blown up drops what it held, as a bundle or a shulker box does. */
    @SubscribeEvent
    public static void destroyed(EntityLeaveLevelEvent event) {
        if (!(event.getEntity() instanceof ItemEntity entity) || !(event.getLevel() instanceof ServerLevel level)) return;
        ItemStack kit = entity.getItem();
        if (!Fremkit.is(kit)) return;
        boolean discarded = entity.getRemovalReason() == Entity.RemovalReason.DISCARDED;
        if (!KitRules.spills(discarded, entity.saveWithoutId(new CompoundTag()).getShort("Health"))) return;
        var load = Fremkit.load(kit);
        kit.set(DataComponents.CONTAINER, ItemContainerContents.EMPTY);
        double x = entity.getX(), y = entity.getY(), z = entity.getZ();
        // after the removal is over: an entity is not added from inside another one's removal
        MinecraftServer server = level.getServer();
        server.tell(new TickTask(server.getTickCount(), () -> {
            for (ItemStack stack : load) {
                if (!stack.isEmpty()) level.addFreshEntity(new ItemEntity(level, x, y, z, stack));
            }
        }));
    }
}
