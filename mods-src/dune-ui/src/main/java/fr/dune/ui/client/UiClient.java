package fr.dune.ui.client;

import com.mojang.blaze3d.platform.InputConstants;
import fr.dune.ui.DuneUi;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.screens.ChatScreen;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.ModContainer;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.config.ModConfig;
import net.neoforged.neoforge.client.event.ClientChatReceivedEvent;
import net.neoforged.neoforge.client.event.ClientPlayerNetworkEvent;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.client.event.RegisterGuiLayersEvent;
import net.neoforged.neoforge.client.event.RegisterKeyMappingsEvent;
import net.neoforged.neoforge.client.event.RenderGuiLayerEvent;
import net.neoforged.neoforge.client.event.ScreenEvent;
import net.neoforged.neoforge.client.gui.VanillaGuiLayers;
import net.neoforged.neoforge.client.settings.KeyConflictContext;
import net.neoforged.neoforge.common.ModConfigSpec;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.entity.player.PlayerInteractEvent;
import org.lwjgl.glfw.GLFW;

/** Everything of the interface that only exists on the side of the player. */
@Mod(value = DuneUi.ID, dist = Dist.CLIENT)
public final class UiClient {
    static final KeyMapping JOURNAL = new KeyMapping("dune.ui.key.journal", KeyConflictContext.IN_GAME,
            InputConstants.Type.KEYSYM, GLFW.GLFW_KEY_Z, "dune.ui.key.category");
    static final ModConfigSpec.BooleanValue ALSO_CHAT;
    private static final ModConfigSpec CONFIG;

    static {
        ModConfigSpec.Builder builder = new ModConfigSpec.Builder();
        ALSO_CHAT = builder.comment("Also write the messages of the pack in the chat").define("messagesInChat", false);
        CONFIG = builder.build();
    }

    public UiClient(IEventBus mod, ModContainer container) {
        container.registerConfig(ModConfig.Type.CLIENT, CONFIG);
        mod.addListener((RegisterKeyMappingsEvent event) -> event.register(JOURNAL));
        mod.addListener((RegisterGuiLayersEvent event) -> event.registerAboveAll(DuneUi.id("messages"),
                (g, delta) -> Messages.render(g, delta.getGameTimeDeltaPartialTick(false))));
        IEventBus bus = NeoForge.EVENT_BUS;
        CloudRenderer.listen(bus);
        bus.addListener((ClientTickEvent.Post event) -> tick());
        bus.addListener(Messages::received);
        bus.addListener(UiClient::layer);
        bus.addListener((ClientPlayerNetworkEvent.LoggingOut event) -> Messages.clear());
        bus.addListener((PlayerInteractEvent.EntityInteract event) -> touched(event));
        bus.addListener((PlayerInteractEvent.RightClickBlock event) -> touched(event));
        bus.addListener((PlayerInteractEvent.RightClickItem event) -> touched(event));
        bus.addListener((ScreenEvent.Closing event) -> {
            if (event.getScreen() instanceof ChatScreen) { // a command typed by the player
                Messages.talk();
            }
        });
    }

    private static void touched(PlayerInteractEvent event) {
        if (event.getLevel().isClientSide) {
            if (event instanceof PlayerInteractEvent.EntityInteract) {
                Messages.talk();
            } else {
                Messages.touch();
            }
        }
    }

    private static void tick() {
        Minecraft minecraft = Minecraft.getInstance();
        OathClient.tick(minecraft);
        if (minecraft.level == null || minecraft.isPaused()) {
            return;
        }
        Messages.tick(minecraft);
        while (JOURNAL.consumeClick()) {
            if (minecraft.screen == null) {
                Entry question = Messages.question();
                if (question != null) {
                    Messages.answered(question); // asked once; the journal keeps it
                    minecraft.setScreen(new TalkScreen(question));
                } else {
                    minecraft.setScreen(new JournalScreen());
                }
            }
        }
    }

    private static void layer(RenderGuiLayerEvent.Pre event) {
        float partial = event.getPartialTick().getGameTimeDeltaPartialTick(false);
        if (event.getName().equals(VanillaGuiLayers.TITLE)) {
            event.setCanceled(true);
            Messages.title(event.getGuiGraphics(), partial);
        } else if (event.getName().equals(VanillaGuiLayers.OVERLAY_MESSAGE)) {
            event.setCanceled(true);
            Messages.overlay(event.getGuiGraphics(), partial);
        } else if (event.getName().equals(VanillaGuiLayers.EXPERIENCE_LEVEL) && level(event.getGuiGraphics())) {
            event.setCanceled(true);
        }
    }

    /** The number of the level at its usual place, in bone on a dark plate instead of green. False: leave it to the game. */
    private static boolean level(GuiGraphics g) {
        Minecraft minecraft = Minecraft.getInstance();
        if (minecraft.options.hideGui || minecraft.player == null || minecraft.gameMode == null || !minecraft.gameMode.hasExperience()
                || minecraft.player.jumpableVehicle() != null || minecraft.player.experienceLevel <= 0) {
            return false;
        }
        String text = Integer.toString(minecraft.player.experienceLevel);
        int x = (g.guiWidth() - minecraft.font.width(text)) / 2;
        int y = g.guiHeight() - 35;
        int right = x + minecraft.font.width(text);
        g.fill(x - 1, y - 1, right, y + 8, Theme.GROOVE);
        g.fill(x - 2, y, right + 1, y + 7, Theme.GROOVE);
        g.drawString(minecraft.font, text, x, y, Theme.BONE, false);
        return true;
    }
}
