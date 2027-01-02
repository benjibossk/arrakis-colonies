package fr.dune.vehicles;

import java.util.List;
import net.minecraft.ChatFormatting;
import net.minecraft.core.component.DataComponents;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.ListTag;
import net.minecraft.nbt.Tag;
import net.minecraft.network.chat.Component;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResultHolder;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.item.component.CustomData;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.gameevent.GameEvent;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

public final class VehicleItem extends Item {
    private final VehicleKind kind;

    public VehicleItem(VehicleKind kind, Properties properties) {
        super(properties);
        this.kind = kind;
    }

    @Override
    public InteractionResultHolder<ItemStack> use(Level level, Player player, InteractionHand hand) {
        ItemStack stack = player.getItemInHand(hand);
        Houses.settle(stack, player);
        BlockHitResult hit = getPlayerPOVHitResult(level, player, ClipContext.Fluid.ANY);
        if (hit.getType() != HitResult.Type.BLOCK) {
            return InteractionResultHolder.pass(stack);
        }
        Vec3 pos = hit.getLocation();
        VehicleEntity vehicle = new VehicleEntity(DuneVehicles.type(kind), level, kind);
        vehicle.setPos(pos.x, pos.y + 0.02, pos.z);
        vehicle.setYRot(player.getYRot());
        vehicle.yRotO = player.getYRot();
        vehicle.loadFromItem(stack);
        if (!level.noCollision(vehicle, vehicle.getBoundingBox())) {
            return InteractionResultHolder.fail(stack);
        }
        if (!vehicle.hullFits()) {
            player.displayClientMessage(Component.translatable("hud.dune_vehicles.no_room"), true);
            return InteractionResultHolder.fail(stack);
        }
        if (!level.isClientSide) {
            level.addFreshEntity(vehicle);
            level.gameEvent(player, GameEvent.ENTITY_PLACE, pos);
            stack.consume(1, player);
        }
        return InteractionResultHolder.sidedSuccess(stack, level.isClientSide);
    }

    @Override
    public void onCraftedBy(ItemStack stack, Level level, Player player) {
        super.onCraftedBy(stack, level, player);
        Houses.settle(stack, player);
    }

    /** A buggy made by a machine or a colonist takes its House from the first player who carries it. */
    @Override
    public void inventoryTick(ItemStack stack, Level level, Entity holder, int slot, boolean selected) {
        if (holder instanceof Player player) {
            Houses.settle(stack, player);
        }
    }

    @Override
    public void appendHoverText(ItemStack stack, TooltipContext context, List<Component> lines, TooltipFlag flag) {
        CustomData data = stack.getOrDefault(DataComponents.CUSTOM_DATA, CustomData.EMPTY);
        CompoundTag tag = data.copyTag();
        int fuel = tag.getInt("Fuel");
        int mask = 0;
        ListTag kits = tag.getList("Kits", Tag.TAG_STRING);
        for (int i = 0; i < kits.size(); i++) {
            Kit kit = Kit.of(kits.getString(i));
            if (kit != null) {
                mask |= kit.bit();
                lines.add(Component.translatable("item.dune_vehicles.kit_" + kit.id).withStyle(ChatFormatting.BLUE));
            }
        }
        lines.add(Component.translatable("tooltip.dune_vehicles.fuel", fuel * 100 / KitRules.maxFuel(mask))
                .withStyle(ChatFormatting.GOLD));
        lines.add(Component.translatable("tooltip.dune_vehicles.use").withStyle(ChatFormatting.GRAY));
        String[] looks = VehicleEntity.variants(kind);
        if (looks.length > 1) {
            lines.add(Component.translatable(Houses.unsettled(stack) ? "tooltip.dune_vehicles.your_house"
                            : "variant.dune_vehicles." + looks[VehicleEntity.variantOf(kind, stack)])
                    .withStyle(ChatFormatting.DARK_AQUA));
        }
    }
}
