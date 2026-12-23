package fr.dune.pillards.mixin;

import fr.dune.pillards.StyleLock;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Mutable;
import org.spongepowered.asm.mixin.Pseudo;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import java.util.function.Predicate;

/** The window that lists the building styles does not show those of the other Houses. */
@Pseudo
@Mixin(targets = "com.ldtteam.structurize.client.gui.WindowSwitchPack", remap = false)
public abstract class StyleListMixin {
    @Shadow(remap = false) @Final @Mutable private Predicate<Object> packPredicate;

    @Inject(method = "<init>(Ljava/util/function/Supplier;Ljava/util/function/Predicate;)V", at = @At("RETURN"), remap = false)
    private void dune$houseStyles(CallbackInfo ci) {
        packPredicate = packPredicate.and(StyleLock::shown);
    }
}
