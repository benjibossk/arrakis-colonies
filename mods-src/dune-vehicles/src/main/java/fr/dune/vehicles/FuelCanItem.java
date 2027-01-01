package fr.dune.vehicles;

import java.util.List;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;

/** A fuel can, empty or full: one line says what it is for. */
public final class FuelCanItem extends Item {
    public FuelCanItem(Properties properties) {
        super(properties);
    }

    @Override
    public void appendHoverText(ItemStack stack, TooltipContext context, List<Component> lines, TooltipFlag flag) {
        lines.add(Component.translatable("tooltip." + getDescriptionId(stack).substring("item.".length()))
                .withStyle(ChatFormatting.GRAY));
    }
}
