package fr.dune.ships.mixin;

import com.mojang.serialization.Dynamic;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.nbt.NbtOps;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.level.dimension.DimensionType;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * A player who logs in is read from disk in the overworld and only then moved to their own dimension. Sable looks up
 * where they stood on a craft while they are read, so it only finds it in the overworld: elsewhere, a player who left
 * in a seat was put back in it before the craft was loaded, and thrown out at every login. The dimension comes first.
 */
@Mixin(Entity.class)
public abstract class LoginLevelMixin {
    @Inject(method = "load", at = @At("HEAD"))
    private void duneShips$ownLevelFirst(CompoundTag tag, CallbackInfo info) {
        if ((Object) this instanceof ServerPlayer player && tag.contains("LoginPoint") && tag.contains("Dimension")) {
            DimensionType.parseLegacy(new Dynamic<>(NbtOps.INSTANCE, tag.get("Dimension"))).result()
                    .map(player.server::getLevel)
                    .filter(level -> level != player.serverLevel())
                    .ifPresent(player::setServerLevel);
        }
    }
}
