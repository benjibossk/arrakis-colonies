package fr.dune.pillards.caravanes;

import net.neoforged.fml.loading.LoadingModList;
import org.objectweb.asm.tree.ClassNode;
import org.spongepowered.asm.mixin.extensibility.IMixinConfigPlugin;
import org.spongepowered.asm.mixin.extensibility.IMixinInfo;

import java.util.List;
import java.util.Set;

/** Mixin plugin of the caravan patches: does nothing when the patched mod is not installed. */
public final class Greffes implements IMixinConfigPlugin {
    @Override
    public boolean shouldApplyMixin(String cible, String mixin) {
        return LoadingModList.get().getModFileById(cible.startsWith("com.deathfrog.") ? "mctradepost" : "chroniclecaravans") != null;
    }

    @Override
    public void postApply(String cible, ClassNode classe, String mixin, IMixinInfo info) {
        Reecriture.appliquer(cible, classe);
    }

    @Override
    public void preApply(String cible, ClassNode classe, String mixin, IMixinInfo info) {
    }

    @Override
    public void onLoad(String paquet) {
    }

    @Override
    public String getRefMapperConfig() {
        return null;
    }

    @Override
    public void acceptTargets(Set<String> miennes, Set<String> autres) {
    }

    @Override
    public List<String> getMixins() {
        return null;
    }
}
