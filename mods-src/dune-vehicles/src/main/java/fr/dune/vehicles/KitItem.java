package fr.dune.vehicles;

import java.util.List;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;

/** A kit waiting for its vehicle: a right-click on the vehicle fits it. */
public final class KitItem extends Item {
    public final Kit kit;

    public KitItem(Kit kit, Properties properties) {
        super(properties);
        this.kit = kit;
    }

    @Override
    public void appendHoverText(ItemStack stack, TooltipContext context, List<Component> lines, TooltipFlag flag) {
        lines.add(Component.translatable("tooltip.dune_vehicles.kit_" + kit.id).withStyle(ChatFormatting.GRAY));
    }
}
