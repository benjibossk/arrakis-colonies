package fr.dune.bench.mixin;

import com.mojang.blaze3d.platform.InputConstants;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** The game believes it holds the mouse, but the real cursor is never hidden, locked or moved. */
@Mixin(InputConstants.class)
abstract class InputConstantsMixin {
    @Inject(method = "grabOrReleaseMouse", at = @At("HEAD"), cancellable = true)
    private static void bench$leaveCursorAlone(long window, int mode, double x, double y, CallbackInfo ci) {
        ci.cancel();
    }
}
