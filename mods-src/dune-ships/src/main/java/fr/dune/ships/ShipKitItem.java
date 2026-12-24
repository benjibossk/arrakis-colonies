package fr.dune.ships;

import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.item.context.UseOnContext;

/** A folded ship: unfolds in front of the player, or says why it cannot and stays in the hand. */
public final class ShipKitItem extends Item {
    private static final int COOLDOWN = 40;

    public ShipKitItem(Properties properties) {
        super(properties);
    }

    @Override
    public Component getName(ItemStack stack) {
        ResourceLocation ship = stack.get(DuneShips.SHIP.get());
        return ship == null ? super.getName(stack)
                : Component.translatable("item.dune_ships.ship_kit.of", ShipDefinition.name(ship));
    }

    @Override
    public InteractionResult useOn(UseOnContext context) {
        if (!(context.getLevel() instanceof ServerLevel level)
                || !(context.getPlayer() instanceof ServerPlayer player)) {
            return InteractionResult.sidedSuccess(context.getLevel().isClientSide());
        }
        ItemStack stack = context.getItemInHand();
        ResourceLocation ship = stack.get(DuneShips.SHIP.get());
        if (ship == null || player.getCooldowns().isOnCooldown(this)) {
            return InteractionResult.FAIL;
        }
        // a refused try costs a scan of the whole box: not every tick
        player.getCooldowns().addCooldown(this, COOLDOWN);
        if (context.getClickedFace() != Direction.UP) {
            player.displayClientMessage(Component.translatable("message.dune_ships.ground"), false);
            return InteractionResult.FAIL;
        }
        BlockPos ground = context.getClickedPos();
        if (!level.getBlockState(ground).canBeReplaced()) {
            ground = ground.above();
        }
        ShipBuilder.Result result = ShipBuilder.deploy(level, ship, ground, player.getDirection(),
                stack.getOrDefault(DuneShips.TANK.get(), 0), player);
        if (result.helm() == null) {
            player.displayClientMessage(result.message(), false);
            return InteractionResult.FAIL;
        }
        stack.consume(1, player);
        player.displayClientMessage(result.message(), false);
        return InteractionResult.CONSUME;
    }

    @Override
    public void appendHoverText(ItemStack stack, TooltipContext context, List<Component> lines, TooltipFlag flag) {
        ResourceLocation ship = stack.get(DuneShips.SHIP.get());
        if (ship != null && context.registries() != null) {
            context.registries().lookup(ShipDefinition.REGISTRY)
                    .flatMap(ships -> ships.get(ResourceKey.create(ShipDefinition.REGISTRY, ship)))
                    .flatMap(def -> def.value().house())
                    .ifPresent(house -> lines.add(Component.translatable("tooltip.dune_ships.house",
                            ShipDefinition.houseName(house)).withStyle(net.minecraft.ChatFormatting.GOLD)));
        }
        lines.add(Component.translatable("tooltip.dune_ships.use").withStyle(net.minecraft.ChatFormatting.GRAY));
        lines.add(Component.translatable("tooltip.dune_ships.pack").withStyle(net.minecraft.ChatFormatting.GRAY));
    }
}
