package fr.dune.ships.client;

import com.mojang.blaze3d.platform.InputConstants;
import dev.ryanhcode.sable.mixinhelpers.camera.new_camera_types.SableCameraTypes;
import fr.dune.ships.CableView;
import fr.dune.ships.DuneShips;
import fr.dune.ships.PilotView;
import fr.dune.ships.RigView;
import fr.dune.ships.ShipNetwork;
import fr.dune.ships.ShipNetwork.Input;
import fr.dune.ships.ShipNetwork.Status;
import net.minecraft.client.CameraType;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.Options;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.network.chat.Component;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.ModContainer;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.config.ModConfig;
import net.neoforged.neoforge.client.event.ClientPlayerNetworkEvent;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.client.event.RegisterGuiLayersEvent;
import net.neoforged.neoforge.client.event.RegisterKeyMappingsEvent;
import net.neoforged.neoforge.client.gui.ConfigurationScreen;
import net.neoforged.neoforge.client.gui.IConfigScreenFactory;
import net.neoforged.neoforge.client.settings.IKeyConflictContext;
import net.neoforged.neoforge.client.settings.KeyConflictContext;
import net.neoforged.neoforge.client.settings.KeyModifier;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.network.PacketDistributor;
import org.jetbrains.annotations.Nullable;
import org.lwjgl.glfw.GLFW;

/** Keys and gauges of the pilot. */
@Mod(value = DuneShips.MODID, dist = Dist.CLIENT)
public final class ShipClient {
    private static final int REPEAT = 10;

    /** Only counts at a helm, so that sharing the sprint key is not a conflict. */
    private static final IKeyConflictContext AT_HELM = new IKeyConflictContext() {
        @Override
        public boolean isActive() {
            return KeyConflictContext.IN_GAME.isActive() && PilotView.current() != null;
        }

        @Override
        public boolean conflicts(IKeyConflictContext other) {
            return other == this;
        }
    };
    /** Same key as the ornithopter; sneak would leave the seat. */
    private static final KeyMapping DESCEND = new KeyMapping("key.dune_ships.descend", AT_HELM,
            InputConstants.Type.KEYSYM, GLFW.GLFW_KEY_LEFT_CONTROL, "key.categories.dune_ships");
    private static final KeyMapping HOOK = new KeyMapping("key.dune_ships.hook", AT_HELM,
            InputConstants.Type.KEYSYM, GLFW.GLFW_KEY_U, "key.categories.dune_ships");

    @Nullable
    private static Input sent;
    private static int sentAgo;
    private static boolean shipView;

    public ShipClient(IEventBus modBus, ModContainer container) {
        container.registerConfig(ModConfig.Type.CLIENT, ShipConfig.SPEC);
        container.registerExtensionPoint(IConfigScreenFactory.class, ConfigurationScreen::new);
        modBus.addListener((RegisterKeyMappingsEvent event) -> {
            event.register(DESCEND);
            event.register(HOOK);
        });
        modBus.addListener((RegisterGuiLayersEvent event) ->
                event.registerAboveAll(DuneShips.id("helm"), ShipClient::render));
        NeoForge.EVENT_BUS.addListener((ClientTickEvent.Post event) -> tick());
        NeoForge.EVENT_BUS.addListener(CableRenderer::render);
        NeoForge.EVENT_BUS.addListener(RigRenderer::render);
        NeoForge.EVENT_BUS.addListener(RigRenderer::sound);
        NeoForge.EVENT_BUS.addListener((ClientPlayerNetworkEvent.LoggingOut event) -> {
            CableView.clear();
            RigView.clear();
        });
    }

    /**
     * The key itself, not {@link KeyMapping#isDown()}: NeoForge holds back a mapping without modifier while Ctrl, Shift
     * or Alt is down, unless its context conflicts with the game's, and Ctrl is the default key here.
     */
    private static boolean descending() {
        InputConstants.Key key = DESCEND.getKey();
        Minecraft minecraft = Minecraft.getInstance();
        if (key.getType() == InputConstants.Type.KEYSYM && key.getValue() != InputConstants.UNKNOWN.getValue()
                && DESCEND.getKeyModifier() == KeyModifier.NONE) {
            return minecraft.screen == null
                    && InputConstants.isKeyDown(minecraft.getWindow().getWindow(), key.getValue());
        }
        return DESCEND.isDown();
    }

    /**
     * The plain view from behind would stay in the cabin. Sable has one centred on the craft, as far away as the craft
     * is large, stopped by the terrain only: the pilot gets it in its place.
     */
    private static void enterShipView() {
        Options options = Minecraft.getInstance().options;
        if (options.getCameraType() == CameraType.THIRD_PERSON_BACK) {
            options.setCameraType(SableCameraTypes.SUB_LEVEL_VIEW);
            shipView = true;
        } else if (options.getCameraType() == CameraType.FIRST_PERSON) {
            shipView = false;
        }
    }

    /** Back to the view the pilot had; Sable alone would leave them in first person. */
    private static void leaveShipView() {
        if (shipView) {
            Minecraft.getInstance().options.setCameraType(CameraType.THIRD_PERSON_BACK);
            shipView = false;
        }
    }

    private static void tick() {
        Status status = PilotView.current();
        LocalPlayer player = Minecraft.getInstance().player;
        if (status == null) {
            leaveShipView();
            sent = null;
            return;
        }
        if (player == null || !player.isPassenger()) {
            PilotView.clear();
            leaveShipView();
            sent = null;
            return;
        }
        enterShipView();
        Input input = new Input(status.helm(), axis(player.input.up, player.input.down),
                axis(player.input.left, player.input.right), axis(player.input.jumping, descending()));
        if (!input.equals(sent) || ++sentAgo >= REPEAT) {
            PacketDistributor.sendToServer(input);
            sent = input;
            sentAgo = 0;
        }
        while (HOOK.consumeClick()) {
            PacketDistributor.sendToServer(new ShipNetwork.Hook(status.helm()));
        }
    }

    private static byte axis(boolean plus, boolean minus) {
        return (byte) ((plus ? 1 : 0) - (minus ? 1 : 0));
    }

    private static void render(GuiGraphics graphics, DeltaTracker delta) {
        Minecraft minecraft = Minecraft.getInstance();
        Status status = PilotView.current();
        if (status == null || minecraft.options.hideGui) {
            return;
        }
        int fuel = status.fuel();
        graphics.fill(4, 4, 112, 48, 0x80000000);
        graphics.drawString(minecraft.font, Component.translatable("hud.dune_ships.fuel", fuel),
                8, 8, fuel > 15 ? 0xFFE8C070 : 0xFFFF5555);
        graphics.drawString(minecraft.font,
                Component.translatable("hud.dune_ships.speed", Math.round(status.speed() * 0.36)), 8, 19, 0xFFFFFFFF);
        if (status.height() >= 0) {
            graphics.drawString(minecraft.font, Component.translatable("hud.dune_ships.height", status.height()),
                    8, 30, 0xFFB0D0B0);
        }
        graphics.fill(8, 42, 108, 44, 0xFF404040);
        graphics.fill(8, 42, 8 + fuel, 44, 0xFFE8A030);

        Component hint = null;
        if (fuel == 0) {
            hint = Component.translatable("hud.dune_ships.no_fuel");
        } else if ((status.flags() & Status.LANDED) != 0) {
            hint = Component.translatable("hud.dune_ships.take_off",
                    minecraft.options.keyJump.getTranslatedKeyMessage(), DESCEND.getTranslatedKeyMessage());
        } else if ((status.flags() & Status.BLOCKED) != 0) {
            hint = Component.translatable("hud.dune_ships.blocked");
        } else if ((status.flags() & Status.GLIDING) != 0) {
            hint = Component.translatable("hud.dune_ships.gliding");
        } else if ((status.flags() & Status.DIVING) != 0) {
            hint = Component.translatable("hud.dune_ships.diving");
        } else if ((status.flags() & Status.WINCHING) != 0) {
            hint = Component.translatable("hud.dune_ships.winching");
        } else if ((status.flags() & Status.HOOK) != 0) {
            hint = Component.translatable("hud.dune_ships.hook", HOOK.getTranslatedKeyMessage());
        } else if ((status.flags() & Status.LADEN) != 0) {
            hint = Component.translatable("hud.dune_ships.laden", DESCEND.getTranslatedKeyMessage(),
                    HOOK.getTranslatedKeyMessage());
        }
        if (hint != null) {
            graphics.drawString(minecraft.font, hint, 8, 54, 0xFFE8C070);
        }
    }
}
