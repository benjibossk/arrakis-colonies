package fr.dune.pillards.caravanes;

import com.mojang.logging.LogUtils;
import net.minecraft.client.Minecraft;
import net.minecraft.resources.ResourceLocation;
import net.neoforged.fml.ModList;
import net.neoforged.neoforge.client.event.ScreenEvent;

/**
 * The guide of Chronicle Caravans shows llamas, green grass and merchant towns that are closed here. Its key and its
 * button open the page of the Dune guide instead. Without Patchouli, the author's guide stays.
 */
final class GuideClient {
    private static final ResourceLocation LIVRE = ResourceLocation.fromNamespaceAndPath("dune", "guide");
    private static final ResourceLocation PAGE = ResourceLocation.fromNamespaceAndPath("dune", "caravanes");

    private GuideClient() {
    }

    static void ouvrir(ScreenEvent.Opening e) {
        if (e.getNewScreen() == null || !e.getNewScreen().getClass().getName().equals("com.chroniclecaravans.client.guide.GuideScreen")
                || !ModList.get().isLoaded("patchouli")) {
            return;
        }
        e.setCanceled(true);
        Minecraft mc = Minecraft.getInstance();
        mc.tell(() -> {
            if (mc.player == null) {
                return;
            }
            if (mc.player.containerMenu != mc.player.inventoryMenu) {
                mc.player.closeContainer();
            }
            try {
                Object api = Class.forName("vazkii.patchouli.api.PatchouliAPI").getMethod("get").invoke(null);
                Class.forName("vazkii.patchouli.api.PatchouliAPI$IPatchouliAPI")
                    .getMethod("openBookEntry", ResourceLocation.class, ResourceLocation.class, int.class).invoke(api, LIVRE, PAGE, 0);
            } catch (ReflectiveOperationException x) {
                LogUtils.getLogger().error("The caravan page of the Dune guide could not be opened", x);
            }
        });
    }
}
