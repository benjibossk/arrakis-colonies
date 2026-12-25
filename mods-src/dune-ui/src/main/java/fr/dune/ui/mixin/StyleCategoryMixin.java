package fr.dune.ui.mixin;

import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyArg;

/**
 * Structurize heads each group of styles with the id of the mod that ships them ("Dune_pillards").
 * The folder of the blueprints has to be that id, so only the heading is changed.
 */
@Mixin(targets = "com.ldtteam.structurize.client.gui.WindowSwitchPack$CategoryDrawableComponent", remap = false)
abstract class StyleCategoryMixin {
    @ModifyArg(method = "render", remap = false, at = @At(value = "INVOKE", remap = false,
            target = "Lorg/apache/commons/lang3/StringUtils;capitalize(Ljava/lang/String;)Ljava/lang/String;"))
    private String duneUi$nameOfTheStyles(String owner) {
        return "dune_pillards".equals(owner) ? "Arrakis Colonies" : owner;
    }
}
